/* Shared by Apps by Adam's outgoing caption and email builders. */
(() => {
  const tags = (value, {source, medium, campaign} = {}) => {
    try {
      const url = new URL(value);
      if (url.protocol !== "https:" || !["appsbyadam.app", "www.appsbyadam.app"].includes(url.host) ||
          url.username || url.password || url.pathname.startsWith("/assets/")) return value;
      for (const [key, tag] of Object.entries({utm_source:source, utm_medium:medium, utm_campaign:campaign})) {
        if (tag && !url.searchParams.has(key)) url.searchParams.set(key, tag);
      }
      return url.href;
    } catch { return value; }
  };

  globalThis.appsByAdamLinks = {
    tag: tags,
    text(text, context) {
      return String(text).replace(/https:\/\/(?:www\.)?appsbyadam\.app(?=[/?#\s)\"'<>.,;!?]|$)[^\s<>"']*/gi, match => {
        const link = match.replace(/[).,!?:;]+$/, "");
        return tags(link, context) + match.slice(link.length);
      });
    }
  };
})();
