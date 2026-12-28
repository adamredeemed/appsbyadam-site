export const providers = {
  gmail: { name: 'Gmail', domains: ['gmail', 'googlemail'], web: 'https://mail.google.com/', app: 'googlegmail://' },
  outlook: { name: 'Outlook', domains: ['outlook', 'hotmail', 'live', 'msn'], web: 'https://outlook.live.com/mail/', app: 'ms-outlook://' },
  yahoo: { name: 'Yahoo Mail', domains: ['yahoo', 'ymail'], web: 'https://mail.yahoo.com/', app: 'ymail://' },
  apple: { name: 'Apple Mail', domains: ['icloud', 'me', 'mac'], web: 'https://www.icloud.com/mail/', app: 'message://' },
};

export function pickProvider(domain) {
  const normalized = domain.toLowerCase();
  return Object.keys(providers).find(key =>
    providers[key].domains.some(name => normalized === name + '.com')
  );
}

export function offerFor(offers, id) {
  return offers.find(offer => offer.id === id) ?? {
    brand: 'ministry', headline: "It's on its way", channel: 'email',
  };
}

function openMail(event, provider, phone, link) {
  if (!phone || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();

  const cancel = () => {
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', cancel);
  };
  const onVisibility = () => {
    if (document.hidden) cancel();
  };
  const timer = setTimeout(() => {
    cancel();
    if (document.hidden) return;
    link.querySelector('[data-step="fallback"]').click();
    location.assign(provider.web);
  }, 1200);

  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', cancel);
  location.assign(provider.app);
}

function contactFile(offer) {
  const escape = value => value.replace(/\\/g, '\\\\').replace(/\r?\n|\r/g, '\\n').replace(/[;,]/g, '\\$&');
  const card = [
    'BEGIN:VCARD', 'VERSION:3.0', 'N:;' + escape(offer.senderName) + ';;;',
    'FN:' + escape(offer.senderName), 'EMAIL:' + escape(offer.senderAddress),
    'END:VCARD', '',
  ].join('\r\n');
  return 'data:text/vcard;charset=utf-8,' + encodeURIComponent(card);
}

export function mountGuide(root, { offer = {}, email = '', domain = email.trim().split('@').at(-1), onWrong, onProviderClick, newTab = false } = {}) {
  const phone = /iPhone|iPod|Android.*Mobile/i.test(navigator.userAgent);
  const sms = offer.channel === 'sms';
  const primary = pickProvider(domain);
  root.classList.add('inbox-guide');
  root.innerHTML = /* safe-html: fixed template, no data */ `
    <h2 class="inbox-title" tabindex="-1">Check your inbox</h2>
    <div class="inbox-email">
      <ol>
        <li>Open your email.</li>
        <li class="inbox-find">Look for the email we just sent.</li>
        <li>Can’t find it? Check Promotions or Spam. If it’s there, move it to your inbox.</li>
      </ol>
      <nav aria-label="Email apps"></nav>
    </div>
    <p class="inbox-text" hidden>Look for the text we just sent.</p>
    <a class="inbox-primary inbox-messages" href="sms:" hidden>Open Messages</a>
    <div class="inbox-actions">
      <a data-step="contacts" hidden download="sender.vcf"></a>
      <button type="button" hidden>Wrong email?</button>
    </div>`;
  const find = selector => root.querySelector(selector);
  const title = find('.inbox-title');
  root.setAttribute('aria-label', sms ? 'Check your texts' : 'Check your inbox');
  if (sms) {
    title.textContent = offer.smsNumber ? 'Check your texts from ' + offer.smsNumber : 'Check your texts';
    find('.inbox-email').hidden = true;
    const text = find('.inbox-text');
    if (offer.smsMessage) text.textContent = offer.smsMessage;
    text.hidden = false;
    find('.inbox-messages').hidden = !phone;
    return title;
  }

  if (offer.subject && offer.subject !== 'TODO') {
    const subject = document.createElement('strong');
    subject.textContent = '“' + offer.subject + '”';
    find('.inbox-find').replaceChildren('Look for ', subject, ' from ' + offer.senderName + '.');
  } else if (offer.senderName) {
    find('.inbox-find').textContent = 'Look for an email from ' + offer.senderName + '.';
  }

  const ordered = primary ? [primary, ...Object.keys(providers).filter(key => key !== primary)] : Object.keys(providers);
  for (const key of ordered) {
    const provider = providers[key];
    const link = document.createElement('a');
    link.href = provider.web;
    if (newTab) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    link.dataset.step = 'provider-click';
    link.className = key === primary ? 'inbox-primary' : 'inbox-secondary';
    link.textContent = 'Open ' + provider.name;
    const fallback = document.createElement('span');
    fallback.hidden = true;
    fallback.dataset.step = 'fallback';
    fallback.addEventListener('click', event => event.preventDefault());
    link.append(fallback);
    link.addEventListener('click', event => {
      if (event.target === fallback) return;
      onProviderClick?.();
      openMail(event, provider, phone, link);
    });
    find('nav').append(link);
  }
  if (offer.senderAddress && offer.senderName) {
    const contacts = find('[data-step="contacts"]');
    contacts.href = contactFile(offer);
    contacts.textContent = 'Add ' + offer.senderName + ' to contacts';
    contacts.hidden = false;
  }
  if (onWrong) {
    const back = find('button');
    back.hidden = false;
    back.addEventListener('click', onWrong);
  }
  return title;
}
