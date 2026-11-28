import sodium from 'libsodium-wrappers';
import * as bip39 from 'bip39';

export interface EncryptionKeys {
  publicKey: string; // Base64
  privateKey: string; // Base64
  mnemonic?: string;
}

export interface EncryptedPayload {
  ciphertext: string; // Base64
  nonce: string; // Base64
  ephemeralPublicKey: string; // Base64
}

export interface DualEncryptedPayload {
  recipientPayload: EncryptedPayload;
  senderPayload?: EncryptedPayload;
}

class EncryptionService {
  private isInitialized = false;

  async init() {
    if (this.isInitialized) return;
    await sodium.ready;
    this.isInitialized = true;
  }

  async generateMnemonic(): Promise<string> {
    return bip39.generateMnemonic();
  }

  async generateKeys(mnemonic?: string): Promise<EncryptionKeys> {
    await this.init();
    
    let keyPair;
    if (mnemonic) {
      if (!bip39.validateMnemonic(mnemonic)) {
        throw new Error('Invalid recovery phrase');
      }
      const seedHex = await bip39.mnemonicToSeed(mnemonic);
      // Libsodium needs a 32-byte seed. BIP39 seed is 64 bytes.
      // We take the first 32 bytes.
      const seed = new Uint8Array(seedHex.slice(0, 32));
      keyPair = sodium.crypto_box_seed_keypair(seed);
    } else {
      keyPair = sodium.crypto_box_keypair();
    }

    return {
      publicKey: sodium.to_base64(keyPair.publicKey),
      privateKey: sodium.to_base64(keyPair.privateKey),
      mnemonic
    };
  }

  async encrypt(plaintext: string, recipientPublicKeyBase64: string): Promise<EncryptedPayload> {
    await this.init();
    
    const ephemeralKeyPair = sodium.crypto_box_keypair();
    const nonce = sodium.randombytes_buf(sodium.crypto_box_NONCEBYTES);
    const recipientPublicKey = sodium.from_base64(recipientPublicKeyBase64);
    
    const ciphertext = sodium.crypto_box_easy(
      plaintext,
      nonce,
      recipientPublicKey,
      ephemeralKeyPair.privateKey
    );

    return {
      ciphertext: sodium.to_base64(ciphertext),
      nonce: sodium.to_base64(nonce),
      ephemeralPublicKey: sodium.to_base64(ephemeralKeyPair.publicKey),
    };
  }

  /**
   * Dual-encrypts plaintext for both recipient and sender so that
   * both participants can view and decrypt messages across devices.
   */
  async encryptForBoth(
    plaintext: string,
    recipientPublicKeyBase64: string,
    senderPublicKeyBase64?: string
  ): Promise<DualEncryptedPayload> {
    const recipientPayload = await this.encrypt(plaintext, recipientPublicKeyBase64);
    let senderPayload: EncryptedPayload | undefined;
    if (senderPublicKeyBase64) {
      senderPayload = await this.encrypt(plaintext, senderPublicKeyBase64);
    }
    return {
      recipientPayload,
      senderPayload
    };
  }

  async decrypt(payload: EncryptedPayload, myPrivateKeyBase64: string): Promise<string> {
    await this.init();

    try {
      const ciphertext = sodium.from_base64(payload.ciphertext);
      const nonce = sodium.from_base64(payload.nonce);
      const ephemeralPublicKey = sodium.from_base64(payload.ephemeralPublicKey);
      const myPrivateKey = sodium.from_base64(myPrivateKeyBase64);

      const decrypted = sodium.crypto_box_open_easy(
        ciphertext,
        nonce,
        ephemeralPublicKey,
        myPrivateKey
      );
      return sodium.to_string(decrypted);
    } catch (e) {
      console.error('Decryption failed:', e);
      throw new Error('Could not decrypt message. It may have been encrypted for a different device or key.');
    }
  }

  // Storage helpers (scoped by UID)
  getLocalPrivateKey(uid: string): string | null {
    return localStorage.getItem(`grstudios_e2ee_private_key_${uid}`);
  }

  setLocalPrivateKey(uid: string, privateKey: string) {
    localStorage.setItem(`grstudios_e2ee_private_key_${uid}`, privateKey);
  }

  getLocalPublicKey(uid: string): string | null {
    return localStorage.getItem(`grstudios_e2ee_public_key_${uid}`);
  }

  setLocalPublicKey(uid: string, publicKey: string) {
    localStorage.setItem(`grstudios_e2ee_public_key_${uid}`, publicKey);
  }

  clearKeys(uid: string) {
    localStorage.removeItem(`grstudios_e2ee_private_key_${uid}`);
    localStorage.removeItem(`grstudios_e2ee_public_key_${uid}`);
    localStorage.removeItem(`grstudios_e2ee_mnemonic_${uid}`);
  }
}

export const encryptionService = new EncryptionService();
