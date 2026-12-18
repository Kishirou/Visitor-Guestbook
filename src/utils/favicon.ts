export function setFavicon(logoUrl: string | null | undefined): void {
  const href = logoUrl || '/favicon.svg';
  for (const rel of ['icon', 'shortcut icon']) {
    let icon = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
    if (!icon) {
      icon = document.createElement('link');
      icon.rel = rel;
      document.head.appendChild(icon);
    }
    if (logoUrl) {
      icon.removeAttribute('type');
    } else {
      icon.type = 'image/svg+xml';
    }
    icon.href = href;
  }
}
