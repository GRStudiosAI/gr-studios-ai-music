export function splitPolicyText(text:string):string[]{return text.replace(/\r\n/g,'\n').trim().split(/\n[ \t]*\n/).filter(Boolean);}
