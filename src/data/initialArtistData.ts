import { ArtistProfile, ArtistImage, MusicRelease, ArtistAnnouncement } from '../types/artist';

export const INITIAL_ARTIST_PROFILE: ArtistProfile = {
  artistName: 'Zephyris',
  artistBrand: 'ZPHRIS',
  label: 'GR Studios AI',
  artistType: 'Independent Recording Artist / Digital Creator',
  status: 'Active • Recording & Creative Production',
  location: 'Global / Digital Audio Network',
  shortDescription:
    'ZPHRIS is the official abbreviated artist and creative brand identity for Zephyris and the music released through GR Studios AI.',
  biography:
    'ZPHRIS is the official abbreviated artist and creative brand identity for Zephyris. The artist catalog includes original music across multiple genres, experimental styles, vocal-based production, AI-assisted creative production, beatbox, acapella, rap, R&B, country, cinematic music, and other original musical concepts.\n\nZPHRIS represents the artist identity used for music releases, artwork, promotional materials, digital media, and related creative works associated with GR Studios AI.',
  longDescription:
    'Operating at the intersection of human vocal mastery and cutting-edge creative audio production, ZPHRIS (Zephyris) delivers multi-layered auditory experiences that defy standard sonic categorization. Driven by independent record label and entertainment brand GR Studios AI, every release showcases meticulous sound engineering, acoustic experimentation, and pioneering digital media design.\n\nFrom acoustic beatboxing rhythms and vocal harmonics to high-energy rap cadence, contemporary R&B, storytelling country elements, and the signature ShadowPulse genre family, ZPHRIS retains complete creative direction and intellectual property ownership under GR Studios AI.',
  creativePhilosophy:
    'Fusing raw organic vocal acoustic engineering with advanced AI-assisted creative tools to sculpt futuristic, genre-defying soundscapes without artistic compromise.',
  website: 'https://legal.grstudios.shop/',
  email: 'grstudiosai@grstudios.shop',
  discordUrl: 'https://discord.com/invite/qBxzxBXYgr',
  soundCloudUrl: 'https://soundcloud.com',
  featuredImageId: '',
  photoUrl: '',
  coverUrl: '',
  policies: {
    tos: `1. ACCEPTANCE OF ARTIST TERMS
By accessing, streaming, downloading, or engaging with audio tracks, visuals, artwork, or multimedia releases created by ZPHRIS (Zephyris) and distributed by GR Studios AI, you agree to comply with these Artist Terms of Service.

2. STREAMING & PERSONAL ENJOYMENT
Publicly accessible audio streams and preview tracks provided on legal.grstudios.shop or affiliated official platforms are licensed solely for private, non-commercial personal listening. You may not broadcast, sub-license, resell, or distribute these recordings without prior written permission from GR Studios AI.

3. ARTIST INTELLECTUAL PROPERTY
All audio compositions, sound recordings, vocal performances, beatbox elements, melodic stems, cover art, liner notes, lyrics, and metadata associated with ZPHRIS are the exclusive intellectual property of Zephyris and GR Studios AI. All rights are strictly reserved.

4. USER CONDUCT & INTEGRITY
You agree not to alter, decompile, disguise, reverse-engineer, strip copyright metadata, or falsely misrepresent the authorship or ownership of any works by ZPHRIS or GR Studios AI.

5. ENFORCEMENT & AMENDMENTS
GR Studios AI reserves the right to terminate access, revoke permissions, and initiate legal proceedings against any party violating these Artist Terms.`,

    privacy: `1. ARTIST PORTAL PRIVACY COMMITMENT
GR Studios AI and artist ZPHRIS (Zephyris) respect your privacy. This policy outlines how information is handled when interacting with the official artist profile, music catalog, and licensing inquiry channels.

2. INFORMATION WE COLLECT
We do not sell, rent, or monetize your personal data. We only collect details you voluntarily provide (such as name, email address, company, and project requirements submitted via the Licensing / Contact form) or standard anonymized diagnostic telemetry used to deliver streaming audio efficiently.

3. STREAMING & AUDIO PLAYBACK
Audio streaming sessions on this portal do not install tracking cookies or third-party spyware. CDN delivery logs are retained strictly for bandwidth optimization, anti-piracy validation, and server reliability.

4. INQUIRY RETENTION & SECURITY
Licensing inquiries, sync requests, and legal correspondence are encrypted in transit and stored securely on GR Studios AI infrastructure. Inquiries are retained only as long as necessary to process rights clearances or fulfill legal obligations.

5. CONTACT & RIGHTS
To request data deletion, verify what information is retained, or submit privacy inquiries regarding ZPHRIS artist media, contact grstudiosai@grstudios.shop.`,

    copyright: `1. EXCLUSIVE COPYRIGHT RESERVATION
All musical works, sound recordings, vocal performances, beatbox arrangements, acapella recordings, lyrics, musical compositions, album artwork, promotional images, logos, and digital assets associated with ZPHRIS (Zephyris) are protected under United States and international copyright treaties. All rights are held exclusively by GR Studios AI and Zephyris.

2. NOTICE OF OWNERSHIP
© 2024–2026 GR Studios AI / ZPHRIS (Zephyris). All Rights Reserved. No sound recording or composition may be reproduced, copied, remixed, sampled, redistributed, or publicly performed without an active, executed license from GR Studios AI.

3. NO UNLICENSED SAMPLING OR REMIXES
Using stems, vocal chops, beatbox loops, or instrumentals by ZPHRIS in commercial or non-commercial third-party tracks is strictly prohibited unless clear written sync or master use permission is granted.

4. DMCA & COPYRIGHT AGENT
GR Studios AI actively monitors digital networks for unauthorized distribution, torrenting, stream-ripping, and intellectual property infringement. To file a copyright notification or report unauthorized distribution:
• Designated Agent: GR Studios AI Rights & Legal Department
• Email: grstudiosai@grstudios.shop
• Official URL: https://legal.grstudios.shop/dmca`,

    licensing: `1. MASTER & COMPOSITION LICENSING
GR Studios AI administers all master recording and synchronization rights for the ZPHRIS (Zephyris) catalog. Licenses are available across multiple tiers:
• Film, Television & Streaming Series Sync
• Video Game Soundtracks & Interactive Media
• Commercial Advertising & Corporate Campaigns
• Non-Exclusive Social Media Creator Licenses
• Theatrical, Trailers & Live Event Broadcasts

2. APPLICATION PROCEDURE
To license music by ZPHRIS, submit an inquiry via the Contact / Licensing section below or transmit your project brief directly to grstudiosai@grstudios.shop. Include project title, media type, term, territory, and requested track details.

3. CUSTOM COMPOSITIONS & SOUND DESIGN
Zephyris and GR Studios AI are available for custom original scores, bespoke beatbox audio branding, soundtrack themes, and experimental acoustic design upon mutual contract.`,

    usageRules: `1. PERMITTED USES
• Streaming for personal, non-commercial entertainment.
• Sharing official links to legal.grstudios.shop or verified GR Studios AI artist profiles.
• Educational commentary and fair-use review with clear attribution: "Artist: ZPHRIS (Zephyris) / Label: GR Studios AI".

2. STRICTLY PROHIBITED USES
• UNAUTHORIZED COMMERCIAL REPRODUCTION: Reselling, minting as NFTs, re-uploading to streaming services, or bundling with commercial products.
• AI MODEL TRAINING & VOICE CLONING PROHIBITION: Any use of ZPHRIS audio, vocal recordings, spoken stems, beatbox samples, or musical compositions for training, fine-tuning, distilling, or benchmarking machine learning models, neural voice clones, text-to-music systems, or generative AI datasets is STRICTLY FORBIDDEN without an express, bilateral, executed license agreement signed by an authorized officer of GR Studios AI.
• METADATA STRIPPING: Removing ISRC codes, copyright notices, artist watermarks, or ownership attributes.
• STREAM RIPPING: Automated downloading or scraping of master audio assets.`,
  },
};

export const INITIAL_ARTIST_IMAGES: ArtistImage[] = [];

export const INITIAL_MUSIC_CATALOG: MusicRelease[] = [];

export const INITIAL_ANNOUNCEMENTS: ArtistAnnouncement[] = [
  {
    id: 'ann-1',
    title: 'ZPHRIS Official Artist Portal & Catalog Hub Live',
    date: '2026-10-08',
    category: 'Notice',
    content:
      'GR Studios AI officially launches the unified legal, licensing, and music catalog portal for recording artist ZPHRIS (Zephyris). Explore our verified catalog, review usage policies, and submit sync requests.',
    pinned: true,
    published: true,
  },
  {
    id: 'ann-2',
    title: 'GR Studios AI Master Sound Facilities Active',
    date: '2026-10-04',
    category: 'Release',
    content:
      'GR Studios AI sound facilities are active for analog summing, vocal mastering, spatial audio production, and official artist recording projects.',
    pinned: false,
    published: true,
  },
  {
    id: 'ann-3',
    title: 'Commercial Licensing & Sync Framework Open',
    date: '2026-09-25',
    category: 'Licensing',
    content:
      'Media producers, game studios, and filmmakers may now request direct non-exclusive and exclusive synchronization licenses for ZPHRIS works with rapid turnaround clearance.',
    pinned: false,
    published: true,
  },
];

export const MUSIC_STYLES_DATA = [
  {
    id: 'beatbox',
    title: 'Beatbox & Vocal Percussion',
    badge: 'Acoustic Mastery',
    description:
      'Raw, uncompromised human vocal percussion. Features throat bass, inward lip rolls, modular click rolls, and rapid acoustic polyrhythms recorded through high-end studio diaphragms.',
    techniques: ['Throat Bass Resonance', 'Inward Lip Rolls', 'Multi-Layer Percussion', 'Acoustic Click Rolls'],
    accent: 'cyan',
  },
  {
    id: 'acapella',
    title: 'Acapella & Harmonic Stacks',
    badge: 'Pure Voice',
    description:
      'Intricate harmonic arrangements composed purely of human vocal cords. Layering bass hums, vocal pads, falsetto leads, and rhythmic counters without synthetic instruments.',
    techniques: ['Polyphonic Voicing', 'Bass Vibrato Hum', 'Modal Modulation', 'Micro-Choral Stacks'],
    accent: 'purple',
  },
  {
    id: 'ai-assisted',
    title: 'AI-Assisted Creative Production',
    badge: 'Next-Gen Sound',
    description:
      'Innovative sonic experimentation integrating machine-assisted stem design, spectral synthesis, and algorithmic timbre modeling governed strictly by human musicianship.',
    techniques: ['Spectral Resynthesis', 'Algorithmic Melody Seeds', 'Neural Timbre Warping', 'Hybrid Acoustic Stems'],
    accent: 'pink',
  },
  {
    id: 'rap-hiphop',
    title: 'Rap & Hip-Hop',
    badge: 'Cadence & Lyricism',
    description:
      'High-energy technical delivery, intricate rhyme schemes, syncopated pocket flows, and hard-hitting 808 percussion crafted for modern rap connoisseurs.',
    techniques: ['Multi-Syllabic Cadence', 'Syncopated Pocket Flow', 'Distorted Sub 808s', 'Double-Time Switches'],
    accent: 'emerald',
  },
  {
    id: 'rnb-soul',
    title: 'R&B & Neo-Soul',
    badge: 'Emotional Depth',
    description:
      'Silky, emotive melodies layered with warm Rhodes keyboards, vintage tape warmth, and intimate vocal textures exploring vulnerability, resilience, and late-night contemplation.',
    techniques: ['Melismatic Runs', 'Tape-Saturated Chords', 'Silky Falsetto Stacks', 'Groove Modulation'],
    accent: 'amber',
  },
  {
    id: 'country-acoustic',
    title: 'Modern Country & Acoustic',
    badge: 'Narrative Storytelling',
    description:
      'Heartfelt acoustic guitar storytelling, country melodic phrasing, organic percussion, and evocative lyricism grounding the listener in authentic emotional landscapes.',
    techniques: ['Acoustic Fingerpicking', 'Southern Twang Nuances', 'Pedal Steel Emulations', 'Narrative Stanza Form'],
    accent: 'orange',
  },
  {
    id: 'cinematic',
    title: 'Cinematic & Soundtrack',
    badge: 'Visual Audio',
    description:
      'Monumental sonic architecture designed for motion pictures, dramatic game sequences, and trailer syncs. Combines massive low-end brass with haunting spatial atmospheres.',
    techniques: ['Braam Low Hits', 'Atmospheric Drones', 'Trailer Rise Risers', 'Spatial Orchestration'],
    accent: 'blue',
  },
  {
    id: 'experimental',
    title: 'Experimental & Ambient',
    badge: 'Uncharted Territory',
    description:
      'Defying conventional rhythm and tonality. Unorthodox field recordings, granular vocal synthesis, microtonal tuning, and meditative ambient frequency beds.',
    techniques: ['Granular Synthesis', 'Field Audio Artifacts', 'Microtonal Shifting', 'Generative Reverb Tails'],
    accent: 'violet',
  },
];

export const SHADOWPULSE_INFO = {
  name: 'ShadowPulse',
  family: 'Original Genre Family by ZPHRIS & GR Studios AI',
  tagline: 'Where Sub-Bass Shadows Meet Human Pulse Resonance',
  origin:
    'Conceived and developed exclusively by recording artist ZPHRIS (Zephyris) and GR Studios AI, ShadowPulse is a proprietary acoustic-electronic genre family born from the fusion of organic human beatbox sub-bass harmonics and dystopian cinematic sound design.',
  description:
    'ShadowPulse combines the raw visceral power of human vocal bass frequencies with industrial darkwave aesthetics, syncopated half-time drum pulses, and neon cybernetic synth sweeps. Unlike conventional electronic genres that rely purely on synthetic oscillators, ShadowPulse roots its sonic foundation in human anatomical resonance before launching into hyper-modern spatial processing.',
  pillars: [
    {
      title: 'Human Anatomical Foundation',
      detail:
        'Every ShadowPulse composition features foundational low frequencies generated by acoustic vocal throat bass, lip rolls, or breath textures rather than standard synthesized sine waves.',
    },
    {
      title: 'Cinematic Suspense Dynamics',
      detail:
        'Paced like a high-tension psychological motion picture, ShadowPulse transitions between eerie near-silent vocal breathing and massive sonic detonations.',
    },
    {
      title: 'Cyber-Industrial Textures',
      detail:
        'Industrial metallic accents, modular glitch sequences, and neon synth arpeggios that establish an unmistakably futuristic dystopian ambiance.',
    },
    {
      title: 'Independent Ownership',
      detail:
        '100% created, produced, and trademarked under GR Studios AI and ZPHRIS (Zephyris), establishing an authentic proprietary catalog.',
    },
  ],
  subVariants: [
    { name: 'ShadowPulse Core', tempo: '128–140 BPM', character: 'Heavy visceral throat bass, aggressive vocal percussives, dark cyber synths.' },
    { name: 'ShadowPulse Ambient', tempo: '75–90 BPM', character: 'Subterranean drone textures, meditative breath frequencies, spatial reverbs.' },
    { name: 'ShadowPulse Cyber', tempo: '140–160 BPM', character: 'High-speed industrial glitch runs, rapid beatbox cipher chops, synth-wave energy.' },
    { name: 'ShadowPulse Acoustic', tempo: 'Free Rhythm', character: 'Pure microphone acoustics, untreated vocal harmonics, raw human resonance.' },
  ],
};
