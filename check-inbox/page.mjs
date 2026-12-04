import { mountGuide, offerFor } from './inbox.mjs';

let offers = [];
try {
  const response = await fetch('./offers.json');
  if (response.ok) offers = await response.json();
} catch {
  // The generic inbox guide is usable while the offer list is unavailable.
}
const offer = offerFor(offers, inboxQuery.searchParams.get('for'));
if (!offer.id && inboxQuery.searchParams.get('phone') === '1') offer.channel = 'sms';

const id = key => document.getElementById(key);
document.documentElement.dataset.brand = offer.brand;
id('brand').textContent = offer.brand === 'apps' ? 'Apps by Adam' : 'Adam Redeemed';
id('headline').textContent = offer.headline ?? 'Your ' + offer.item + ' is on its way';
if (offer.picture) {
  id('picture').src = offer.picture;
  id('picture').hidden = false;
  id('envelope').hidden = true;
}

const guide = document.querySelector('.guide');
const resend = guide.querySelector('[data-resend-url]');
mountGuide(guide, {
  offer, domain: emailDomain,
  onWrong: offer.checkout ? undefined : () => history.back(),
});
guide.append(resend);
document.querySelector('main').dataset.step = 'shown';
