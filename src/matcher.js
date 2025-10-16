import config from './config.js';

/** Extract filename from a URL's path (e.g., sc4.jpg). */
function filenameFromUrl(url) {
  try {
    const u = new URL(url);
    return (u.pathname.split('/').pop() || '').split('?')[0];
  } catch {
    return '';
  }
}

export function isScamFilename(name) {
  if (!name) return false;
  return config.patterns.filenameRegexes.some(r => r.test(name));
}

export function isScamAttachment(attachment) {
  const name = (attachment.name || '').trim();
  const url = attachment.url || '';
  const fromUrl = filenameFromUrl(url);

  const hostOk = (() => {
    try {
      const host = new URL(url).host;
      return config.patterns.allowedHosts.length
        ? config.patterns.allowedHosts.includes(host)
        : true;
    } catch { return true; }
  })();

  return hostOk && (isScamFilename(name) || isScamFilename(fromUrl));
}

export function findScamAttachments(message) {
  const hits = [];

  // Attachments
  for (const att of message.attachments.values()) {
    const name = att.name || '';
    const url = att.url || '';
    const fname = filenameFromUrl(url);

    // Config‑driven filename detection
    if (isScamFilename(name) || isScamFilename(fname)) {
      hits.push({ type: 'attachment', name: name || fname, url });
    }

    // Numeric filenames like 1.jpg, 22.png, 1234.jpeg
    if (/^\d+\.(png|jpe?g|gif)$/i.test(name)) {
      hits.push({ type: 'numeric-name', name, url });
    }

    // Very short random names like dfd.png, abc.jpg
    if (/^[a-z]{2,4}\.(png|jpe?g)$/i.test(name)) {
      hits.push({ type: 'short-random', name, url });
    }
  }

  // Heuristic: multiple generic image.png in one message
  if (message.attachments.size >= 3) {
    const allGeneric = [...message.attachments.values()]
      .every(att => (att.name || '').toLowerCase() === 'image.png');
    if (allGeneric) {
      for (const att of message.attachments.values()) {
        hits.push({ type: 'suspicious-bundle', name: att.name, url: att.url });
      }
    }
  }

  // Embeds
  for (const e of message.embeds) {
    const urls = [e.url, e.image?.url, e.thumbnail?.url].filter(Boolean);
    for (const u of urls) {
      const fname = filenameFromUrl(u);
      if (isScamFilename(fname)) {
        hits.push({ type: 'embed', name: fname, url: u });
      }
    }

    // Heuristic: scammy text in embed
    const text = [e.title, e.description].filter(Boolean).join(' ').toLowerCase();
    if (text.includes('crypto') || text.includes('bonus') || text.includes('register')) {
      hits.push({ type: 'embed-text', name: 'suspected scam embed', url: e.url });
    }
  }

  return hits;
}