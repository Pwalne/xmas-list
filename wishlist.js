'use strict';

const endpoint = document.querySelector('meta[name="wishlist-endpoint"]').content;
const sessionStorageKey = 'family-christmas-wishlist-session';
const selectionStorageKey = 'family-christmas-wishlist-selection';
const wishlistTabs = document.querySelector('#wishlist-tabs');
const unlockPanel = document.querySelector('#unlock-panel');
const unlockForm = document.querySelector('#unlock');
const passphrase = document.querySelector('#passphrase');
const unlockButton = unlockForm.querySelector('button');
const status = document.querySelector('#status');
const giftsPanel = document.querySelector('#gifts-panel');
const giftsHeading = document.querySelector('#gifts-heading');
const refresh = document.querySelector('#refresh');
const manage = document.querySelector('#manage-wishlists');
const adminPanel = document.querySelector('#wishlist-admin');
const adminForm = document.querySelector('#admin-unlock');
const adminPassphrase = document.querySelector('#admin-passphrase');
const addListForm = document.querySelector('#add-wishlist');
const wishlistBanner = document.querySelector('#wishlist-banner');
const shippingDetails = document.querySelector('#shipping-details');
const shippingAddress = document.querySelector('#shipping-address');
const shippingCopyStatus = document.querySelector('#shipping-copy-status');
const copySheetStatus = document.querySelector('#copy-sheet-status');
const adminStatus = document.querySelector('#admin-status');
const adminHeading = document.querySelector('#admin-heading');
const cancelAdmin = document.querySelector('#cancel-admin-dialog');
const openAddGift = document.querySelector('#open-add-gift');
const giftAddFooter = document.querySelector('#gift-add-footer');
const editConnectedList = document.querySelector('#edit-connected-list');
const removeConnectedList = document.querySelector('#remove-connected-list');
const addGiftForm = document.querySelector('#add-gift');
const giftImport = document.querySelector('#gift-import');
const importLinks = document.querySelector('#gift-import-links');
const reviewImport = document.querySelector('#review-import');
const trackAmazonLink = document.querySelector('#track-amazon-link');
const savedImports = document.querySelector('#saved-imports');
const savedImportList = document.querySelector('#saved-import-list');
const queueGift = document.querySelector('#queue-gift');
const pendingGiftList = document.querySelector('#pending-gifts');
const giftQueue = document.querySelector('#gift-queue');
const giftQueueHeading = document.querySelector('#gift-queue-heading');
const giftSaveStatus = document.querySelector('#gift-save-status');
const saveGifts = document.querySelector('#save-gifts');
const saveWishlist = document.querySelector('#save-wishlist');
const removeDialog = document.querySelector('#remove-wishlist-dialog');
const removalHeading = document.querySelector('#remove-wishlist-heading');
const removeMessage = document.querySelector('#remove-wishlist-message');
const removalStatus = document.querySelector('#removal-status');
const cancelRemoval = document.querySelector('#cancel-wishlist-removal');
const confirmRemoval = document.querySelector('#confirm-wishlist-removal');
const empty = document.querySelector('#empty');
const giftList = document.querySelector('#gift-list');
const template = document.querySelector('#gift-template');
const priceFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

let token = '';
let gifts = [];
let listRevision;
let busy = false;
let adminToken = '';
let editingList = null;
let managedLists = [];
let pendingGiftId;
let pendingGifts = [];
let pendingImportSources = [];
let removingList = null;
let editingGift = null;
let removingGift = null;
let lists = [];
let selectedList = null;

const errors = {
  incorrect_passphrase: 'That passphrase didn’t match. Try again.',
  rate_limited: 'There have been too many attempts. Wait two minutes and try again.',
  session_expired: 'Your session expired. Enter the family passphrase again.',
  gift_missing: 'This gift may have changed. Refresh the list and try again.',
  gift_changed: 'This gift changed after you opened it. Open it again to see the latest details.',
  busy: 'The wishlist is busy. Please try again.',
  list_unavailable: 'This list’s Google Sheet is unavailable. Ask the list organizer to check its sharing and setup.',
  admin_unavailable: 'Wishlist administration hasn’t been configured.',
  admin_session_expired: 'Admin access expired. Enter the admin passphrase again.',
  invalid_list_settings: 'Enter a child name, a valid Google Sheet link or ID if needed, and the exact gift tab name.',
  invalid_gift: 'Enter a gift name or a valid shopping link, and a nonnegative price with up to two decimal places if needed.',
  invalid_gift_batch: 'Check the pasted gift names, shopping links, and prices, then preview the gifts again.',
  invalid_import_links: 'Paste a public Amazon wishlist link or enter one complete shopping link per line.',
  invalid_amazon_list: 'Enter the public Amazon wishlist or registry link.',
  mixed_import_links: 'Import one Amazon wishlist at a time, separately from individual product links.',
  target_registry_link: 'Open the Target registry and paste its individual product links, one per line.',
  amazon_import_unconfigured: 'Amazon wishlist import needs to be enabled. You can still paste individual product links.',
  amazon_list_unavailable: 'Amazon couldn’t open that list. Check that the link is public or shareable.',
  retailer_blocked: 'The retailer didn’t make the list available right now. Try later or paste individual product links.',
  import_limit: 'The Amazon import service has reached its usage limit. You can still paste individual product links.',
  import_busy: 'Another import is running or the service is busy. Try again shortly.',
  invalid_import_source: 'Choose a public or shareable Amazon wishlist link.',
  import_source_missing: 'This wishlist link is no longer tracked. Reopen Import gifts to refresh the saved links.',
  import_storage_conflict: 'The saved imports tab could not be read. Ask the list organizer to check the Wishlist imports headers in Google Sheets.',
  list_already_added: 'That gift tab is already connected.',
  list_changed: 'This wishlist changed since you opened settings. Close and reopen settings, then try again.',
};

function showStatus(message, isError = false) {
  status.textContent = message;
  status.classList.toggle('error', isError);
  status.classList.remove('opening');
}

function showOpeningStatus() {
  showStatus('Opening wishlist…');
  status.classList.add('opening');
}

function finishOpeningWishlist() {
  if (status.classList.contains('opening')) showStatus('');
}

function updateGiftButtonPlacement() {
  if (giftAddFooter.hidden) return;
  // The footer keeps the same height when the button floats.
  const footerBottom = giftAddFooter.getBoundingClientRect().bottom + window.scrollY;
  giftAddFooter.classList.toggle('floating', footerBottom > document.documentElement.clientHeight + 1);
}

new ResizeObserver(updateGiftButtonPlacement).observe(giftAddFooter.parentElement);
window.addEventListener('resize', updateGiftButtonPlacement);

function storeSession(value) {
  token = value;
  try {
    if (value) sessionStorage.setItem(sessionStorageKey, value);
    else sessionStorage.removeItem(sessionStorageKey);
  } catch {
    // The list remains usable when browser storage is unavailable.
  }
}

function setBusy(value) {
  busy = value;
  unlockButton.disabled = value || !endpoint;
  passphrase.readOnly = value;
  refresh.disabled = value;
  manage.disabled = value;
  openAddGift.disabled = value;
  editConnectedList.disabled = value;
  removeConnectedList.disabled = value;
  adminPanel.querySelectorAll('button').forEach(button => { button.disabled = value; });
  addGiftForm.querySelectorAll('input, select, textarea').forEach(field => { field.disabled = value; });
  confirmRemoval.disabled = value;
  cancelRemoval.disabled = value;
  wishlistTabs.querySelectorAll('button').forEach(button => { button.disabled = value; });
  giftList.querySelectorAll('input').forEach(input => { input.disabled = value || input.dataset.waitingForId === 'true'; });
  document.querySelectorAll('.gift-admin-actions button').forEach(button => {
    button.disabled = value || button.dataset.waitingForId === 'true';
  });
}

function selectWishlist(id) {
  selectedList = lists.find(list => list.id === id) || null;
  const banner = selectedList?.banner || '';
  wishlistBanner.textContent = banner;
  wishlistBanner.hidden = !banner;
  giftsHeading.textContent = selectedList ? selectedList.name + '’s gift ideas' : 'Gift ideas';
  syncAdminControls();
  wishlistTabs.querySelectorAll('button').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.listId === id));
  });
  try {
    if (selectedList) sessionStorage.setItem(selectionStorageKey, selectedList.id);
    else sessionStorage.removeItem(selectionStorageKey);
  } catch {
    // Selection still works for the current page.
  }
}

function renderWishlistTabs() {
  wishlistTabs.replaceChildren();
  for (const list of lists) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary';
    button.dataset.listId = list.id;
    button.textContent = list.name;
    button.addEventListener('click', async () => {
      if (busy || selectedList?.id === list.id) return;
      selectWishlist(list.id);
      clearGifts();
      setBusy(true);
      showOpeningStatus();
      try {
        await loadGifts(true);
      } catch (error) {
        reportError(error, 'Couldn’t open this wishlist. Use Refresh to try again.');
      } finally {
        setBusy(false);
      }
    });
    wishlistTabs.append(button);
  }
  if (adminToken) {
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'secondary';
    add.textContent = '+';
    add.setAttribute('aria-label', 'Connect a spreadsheet');
    add.addEventListener('click', () => {
      if (!busy && adminToken) openListEditor(null);
    });
    wishlistTabs.append(add);
  }
  wishlistTabs.hidden = !lists.length && !adminToken;
}

async function request(action, fields = {}) {
  const url = new URL(endpoint);
  const isAppsScript = url.origin === 'https://script.google.com' &&
    /^\/macros\/s\/[\w-]+\/exec$/.test(url.pathname);
  const isFly = /^https:\/\/[a-z0-9-]+\.fly\.dev$/.test(url.origin) &&
    url.pathname === '/api/wishlist';
  if ((!isAppsScript && !isFly) ||
      url.search || url.hash || url.username || url.password) {
    throw new Error('invalid_endpoint');
  }
  const response = await fetch(url, {
    method: 'POST',
    credentials: 'omit',
    headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
    body: JSON.stringify({ action, token, ...fields }),
    signal: AbortSignal.timeout(['admin_import_gifts', 'admin_sync_import'].includes(action) ? 54000 : 20000),
  });
  if (!response.ok) throw new Error('service_unavailable');
  const result = await response.json();
  if (!result.ok) throw new Error(result.code || 'service_unavailable');
  return result;
}

function shoppingUrl(value) {
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'http:') &&
      !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}

function renderGifts() {
  const availableRows = document.createDocumentFragment();
  const purchasedRows = document.createDocumentFragment();
  gifts.forEach(gift => {
    const row = template.content.cloneNode(true);
    row.firstElementChild.classList.toggle('is-purchased', gift.purchased);
    const name = row.querySelector('.gift-name');
    name.textContent = gift.name;
    if (Number.isFinite(gift.price) && gift.price >= 0) {
      const price = document.createElement('span');
      price.textContent = priceFormat.format(gift.price);
      name.after(price);
    }
    const link = row.querySelector('.shop-link');
    const url = shoppingUrl(gift.url);
    if (url) {
      link.href = url;
      link.setAttribute('aria-label', 'Buy Now: ' + gift.name);
      link.hidden = false;
      const photoUrl = gift.imageUrl;
      if (photoUrl) {
        const photo = row.querySelector('.gift-photo');
        photo.addEventListener('error', () => { photo.hidden = true; }, { once: true });
        photo.hidden = false;
        photo.src = photoUrl;
      }
    }
    const control = row.querySelector('.purchase-control');
    const checkbox = control.querySelector('input');
    control.hidden = gift.purchased;
    row.querySelector('.purchased-label').hidden = !gift.purchased;
    checkbox.setAttribute('aria-label', 'Purchased: ' + gift.name);
    checkbox.dataset.waitingForId = String(!gift.id);
    checkbox.disabled = busy || !gift.id;
    if (!gift.id) control.title = 'Refresh to enable purchase tracking for this gift.';
    checkbox.addEventListener('change', () => {
      checkbox.checked = false;
      if (!busy && gift.id) markPurchased(gift, checkbox);
    });
    const adminActions = row.querySelector('.gift-admin-actions');
    adminActions.hidden = !adminToken || !selectedManagedList();
    for (const [selector, label, removing] of [['.gift-edit', 'Edit', false], ['.gift-remove', 'Delete', true]]) {
      const button = adminActions.querySelector(selector);
      button.dataset.waitingForId = String(!gift.id);
      button.disabled = busy || !gift.id;
      button.setAttribute('aria-label', label + ' ' + gift.name);
      button.title = label + ' gift';
      button.addEventListener('click', () => openGiftAdmin(gift, removing));
    }
    (gift.purchased ? purchasedRows : availableRows).append(row);
  });
  empty.hidden = !!availableRows.childElementCount;
  giftList.replaceChildren(availableRows, purchasedRows);
  empty.textContent = gifts.length ? 'All gifts have been purchased.' : 'No gifts have been added yet.';
}

function displayShippingAddress(address = '') {
  if (address !== shippingAddress.textContent) {
    shippingDetails.open = false;
    shippingCopyStatus.textContent = '';
    shippingAddress.textContent = address;
  }
  shippingDetails.hidden = !address;
}

document.querySelector('#copy-shipping-address').addEventListener('click', async () => {
  const address = shippingAddress.textContent;
  const list = selectedList;
  if (!address) return;
  let message;
  try {
    await navigator.clipboard.writeText(address);
    message = 'Address copied.';
  } catch {
    message = 'Select and copy the address above.';
  }
  if (list === selectedList && address === shippingAddress.textContent) {
    shippingCopyStatus.textContent = message;
  }
});

function clearGifts() {
  gifts = [];
  listRevision = undefined;
  displayShippingAddress();
  renderGifts();
  empty.hidden = true;
}

function showLocked(shouldFocus = true) {
  storeSession('');
  closeAdmin();
  lists = [];
  selectedList = null;
  renderWishlistTabs();
  clearGifts();
  giftsPanel.hidden = true;
  unlockPanel.hidden = false;
  passphrase.value = '';
  if (shouldFocus) passphrase.focus();
}

function syncAdminControls() {
  const canManage = !!adminToken && managedLists.some(list => list.id === selectedList?.id);
  manage.textContent = adminToken ? 'Exit admin' : 'Manage wishlists';
  giftAddFooter.hidden = !canManage;
  updateGiftButtonPlacement();
  editConnectedList.hidden = !canManage;
  removeConnectedList.hidden = !canManage;
  document.querySelectorAll('.gift-admin-actions').forEach(actions => { actions.hidden = !canManage; });
}

function closeAdmin() {
  adminToken = '';
  managedLists = [];
  editingList = null;
  editingGift = null;
  adminForm.reset();
  addListForm.reset();
  resetGiftEntry();
  adminPanel.close();
  renderWishlistTabs();
  selectWishlist(selectedList?.id);
}

function showAdminForm(form, heading, field) {
  adminHeading.textContent = heading;
  for (const candidate of [adminForm, addListForm, addGiftForm]) candidate.hidden = candidate !== form;
  adminStatus.textContent = '';
  if (!adminPanel.open) adminPanel.showModal();
  field.focus();
}

manage.addEventListener('click', () => {
  if (adminToken) {
    closeAdmin();
    showStatus('');
    return;
  }
  showAdminForm(adminForm, 'Manage wishlists', adminPassphrase);
});

cancelAdmin.addEventListener('click', () => adminPanel.close());
adminPanel.addEventListener('cancel', event => {
  if (busy) event.preventDefault();
});

function reportAdminError(error, fallback) {
  if (error.message === 'session_expired') {
    reportError(error, fallback);
    return;
  }
  if (error.message === 'admin_session_expired') {
    closeAdmin();
    showAdminForm(adminForm, 'Manage wishlists', adminPassphrase);
  }
  if (adminPanel.open) adminStatus.textContent = errors[error.message] || fallback;
  else showStatus(errors[error.message] || fallback, true);
}

async function loadManagedLists() {
  const result = await request('admin_lists', { adminToken });
  managedLists = result.lists;
}

adminForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy) return;
  setBusy(true);
  adminStatus.textContent = 'Unlocking settings…';
  try {
    const result = await request('admin_unlock', { passphrase: adminPassphrase.value, includeLists: true });
    adminToken = result.token;
    if (result.lists) managedLists = result.lists;
    else await loadManagedLists();
    adminPanel.close();
    const directory = managedLists.map(({ id, name, banner }) => ({ id, name, banner }));
    if (JSON.stringify(directory) === JSON.stringify(lists)) {
      renderWishlistTabs();
      selectWishlist(selectedList?.id);
    } else {
      await applyWishlistDirectory(directory);
    }
    showStatus('Admin mode unlocked.');
  } catch (error) {
    if (adminToken && adminPanel.open) adminToken = '';
    reportAdminError(error, 'Couldn’t unlock settings. Try again.');
  } finally {
    adminForm.reset();
    setBusy(false);
    if (!adminPanel.open) manage.focus();
  }
});

function selectedManagedList() {
  return managedLists.find(list => list.id === selectedList?.id);
}

function managedListTarget({ id, name, banner, source, tab }) {
  return { adminToken, listId: id, previous: JSON.stringify({ id, name, banner, source, tab }) };
}

function openListEditor(list) {
  editingList = list;
  addListForm.reset();
  copySheetStatus.textContent = '';
  saveWishlist.textContent = list ? 'Save changes' : 'Add wishlist';
  if (list) {
    addListForm.elements.name.value = list.name;
    addListForm.elements.source.value = list.source;
    addListForm.elements.tab.value = list.tab;
    addListForm.elements.banner.value = list.banner || '';
    addListForm.elements.shippingAddress.value = list.shippingAddress || '';
  }
  showAdminForm(addListForm, list ? 'Edit wishlist' : 'Connect a spreadsheet', addListForm.elements.name);
}

document.querySelector('#copy-sheet-headers').addEventListener('click', async () => {
  const row = Array.from(document.querySelectorAll('#sheet-example thead th'), header => header.textContent.trim()).join('\t');
  try {
    await navigator.clipboard.writeText(row);
    copySheetStatus.textContent = 'Copied. Paste into cell A1.';
  } catch {
    copySheetStatus.textContent = 'Copy the header row from the example and paste it into A1.';
  }
});

editConnectedList.addEventListener('click', () => {
  const list = selectedManagedList();
  if (!busy && adminToken && list) openListEditor(list);
});

removeConnectedList.addEventListener('click', () => {
  const list = selectedManagedList();
  if (!list || !adminToken || busy) return;
  removingList = list;
  removalHeading.textContent = 'Remove wishlist?';
  confirmRemoval.textContent = 'Remove wishlist';
  removeMessage.textContent = 'Remove ' + list.name + ' from the website? Its Google Sheet and gifts will be kept.';
  removeDialog.showModal();
});

openAddGift.addEventListener('click', () => {
  const list = selectedManagedList();
  if (!list || !adminToken || busy) return;
  editingGift = null;
  resetGiftEntry();
  giftImport.hidden = false;
  queueGift.hidden = false;
  saveGifts.textContent = 'Done';
  showAdminForm(addGiftForm, 'Add a gift to ' + list.name, addGiftForm.elements.name);
});

function renderPendingGifts() {
  pendingGiftList.replaceChildren();
  giftQueue.hidden = !pendingGifts.length;
  giftQueueHeading.textContent = pendingGifts.length === 1
    ? '1 gift queued' : pendingGifts.length + ' gifts queued';
  for (const gift of pendingGifts) {
    const row = document.createElement('li');
    const details = document.createElement('div');
    const label = document.createElement('strong');
    label.textContent = gift.name || gift.link;
    details.append(label);
    const shoppingLink = shoppingUrl(gift.link);
    const summary = [
      gift.name && shoppingLink ? new URL(shoppingLink).hostname.replace(/^www\./, '') : '',
      gift.price ? priceFormat.format(Number(gift.price)) : '',
      gift.priority !== 'Normal' ? gift.priority + ' priority' : '',
    ].filter(Boolean).join(' · ');
    if (summary) {
      const metadata = document.createElement('small');
      metadata.textContent = summary;
      details.append(metadata);
    }
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'secondary';
    remove.textContent = 'Remove';
    remove.setAttribute('aria-label', 'Remove ' + label.textContent + ' from pending gifts');
    remove.addEventListener('click', () => {
      if (busy) return;
      pendingGifts = pendingGifts.filter(entry => entry !== gift);
      renderPendingGifts();
      adminStatus.textContent = '';
      addGiftForm.elements.name.focus();
    });
    row.append(details, remove);
    pendingGiftList.append(row);
  }
}

function resetGiftEntry() {
  pendingGifts = [];
  pendingImportSources = [];
  pendingGiftId = undefined;
  addGiftForm.reset();
  giftImport.open = false;
  renderSavedImports([]);
  renderPendingGifts();
}

function readGiftEntry() {
  const fields = Object.fromEntries(new FormData(addGiftForm));
  fields.name = fields.name.trim();
  fields.link = fields.link.trim();
  if (!fields.name && !fields.link && !fields.price && fields.priority === 'Normal') return null;
  if ((!fields.name && !fields.link) || (fields.link && !/^https?:\/\/[\w.-]+(?::\d+)?(?:[/?#][^\s\\]*)?$/i.test(fields.link)) ||
      (fields.price && !/^\d{1,9}(?:\.\d{1,2})?$/.test(fields.price))) {
    throw new Error(errors.invalid_gift);
  }
  pendingGiftId ||= crypto.randomUUID();
  return { ...fields, giftId: pendingGiftId };
}

queueGift.addEventListener('click', () => {
  if (busy || editingGift || !selectedManagedList() || !addGiftForm.reportValidity()) return;
  try {
    const gift = readGiftEntry();
    if (!gift) throw new Error(errors.invalid_gift);
    if (pendingGifts.length >= 25) throw new Error('Save these 25 gifts before adding more.');
    pendingGifts.push(gift);
    renderPendingGifts();
    pendingGiftId = undefined;
    const importDraft = importLinks.value;
    addGiftForm.reset();
    importLinks.value = importDraft;
    adminStatus.textContent = '';
    addGiftForm.elements.name.focus();
  } catch (error) {
    adminStatus.textContent = error.message;
  }
});

function importKey(name, link) {
  const url = shoppingUrl(link);
  if (!url) return 'name:' + name.trim().toLowerCase();
  const parsed = new URL(url);
  const host = parsed.hostname.replace(/^www\./, '');
  if (host === 'amazon.com') {
    const asin = parsed.pathname.match(/\/(?:dp|gp\/product)\/([a-z0-9]{10})(?:\/|$)/i)?.[1];
    if (asin) return 'amazon:' + asin.toUpperCase();
  }
  if (host === 'target.com' && parsed.pathname.startsWith('/p/')) {
    const tcin = parsed.pathname.match(/\/A-(\d{6,12})\/?$/i)?.[1];
    if (tcin) return 'target:' + tcin;
  }
  return url;
}

function queueImportItems(result, draft, capacity) {
  const known = new Set([
    ...gifts.map(gift => importKey(gift.name, gift.url)),
    ...pendingGifts.map(gift => importKey(gift.name, gift.link)),
  ]);
  if (draft) known.add(importKey(draft.name, draft.link));
  let skipped = 0;
  let added = 0;
  let remaining = 0;
  for (const gift of result.items) {
    const key = importKey(gift.name, gift.link);
    if (known.has(key)) {
      skipped++;
      continue;
    }
    if (added >= capacity) {
      remaining++;
      continue;
    }
    known.add(key);
    pendingGifts.push({ ...gift, giftId: crypto.randomUUID(), imported: true });
    added++;
  }
  renderPendingGifts();
  const messages = [added ? (added === 1 ? 'Queued 1 gift.' : 'Queued ' + added + ' gifts.') : 'No new gifts to queue.'];
  if (skipped) messages.push('Skipped ' + skipped + (skipped === 1 ? ' duplicate.' : ' duplicates.'));
  if (remaining) messages.push('Save the queued gifts, then review or sync the same source again to see more.');
  if (result.possiblyTruncated) messages.push('The preview contains only part of the source list.');
  return messages;
}

function renderSavedImports(sources) {
  savedImportList.replaceChildren();
  savedImports.hidden = !sources.length;
  for (const source of sources) {
    const url = shoppingUrl(source.url);
    if (!url) continue;
    const row = document.createElement('li');
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = source.title || 'Amazon wishlist ' + new URL(url).pathname.split('/').at(-1);
    row.append(link);
    const synced = new Date(source.lastSync);
    if (Number.isFinite(synced.getTime())) {
      const date = document.createElement('small');
      date.textContent = 'Last synced ' + synced.toLocaleString();
      row.append(date);
    }
    const actions = document.createElement('div');
    actions.className = 'actions';
    for (const [label, action] of [['Sync', 'admin_sync_import'], ['Stop tracking', 'admin_forget_import']]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'secondary';
      button.disabled = busy;
      button.textContent = label;
      button.setAttribute('aria-label', label + ' ' + link.textContent);
      button.addEventListener('click', () => changeSavedImport(action, source));
      actions.append(button);
    }
    row.append(actions);
    savedImportList.append(row);
  }
}

giftImport.addEventListener('toggle', async () => {
  const list = selectedManagedList();
  if (!giftImport.open || giftImport.hidden || busy || !adminToken || !list) return;
  const session = adminToken;
  const stillOpen = () => giftImport.open && adminPanel.open && adminToken === session &&
    !addGiftForm.hidden && !giftImport.hidden && selectedManagedList()?.id === list.id;
  try {
    const result = await request('admin_import_sources', managedListTarget(list));
    if (stillOpen() && !busy) renderSavedImports(result.importSources);
  } catch (error) {
    if (stillOpen() && !busy) reportAdminError(error, 'Couldn’t load the saved wishlist links.');
  }
});

trackAmazonLink.addEventListener('click', async () => {
  const list = selectedManagedList();
  if (busy || !adminToken || !list) return;
  const url = importLinks.value.trim();
  if (!url || /\s/.test(url)) {
    adminStatus.textContent = errors.invalid_import_source;
    return;
  }
  setBusy(true);
  adminStatus.textContent = '';
  try {
    const result = await request('admin_add_gifts', {
      ...managedListTarget(list), importSources: [{ url }],
    });
    const savedURLs = new Set(result.importSources.map(source => source.url));
    pendingImportSources = pendingImportSources.filter(source => !savedURLs.has(source.url));
    renderSavedImports(result.importSources);
    adminStatus.textContent = 'Amazon wishlist link saved for future syncs.';
  } catch (error) {
    reportAdminError(error, 'Couldn’t save this wishlist link. Try again.');
  } finally {
    setBusy(false);
  }
});

async function changeSavedImport(action, source) {
  const list = selectedManagedList();
  if (busy || !adminToken || !list) return;
  const syncing = action === 'admin_sync_import';
  let draft;
  let capacity = 0;
  if (syncing) {
    try {
      draft = readGiftEntry();
      capacity = 25 - pendingGifts.length - (draft ? 1 : 0);
    } catch {
      // Purchase updates can still be synced while a gift draft is incomplete.
    }
  }
  setBusy(true);
  adminStatus.textContent = '';
  if (syncing) giftSaveStatus.textContent = 'Syncing Amazon wishlist…';
  try {
    const result = await request(action, { ...managedListTarget(list), importUrl: source.url });
    renderSavedImports(result.importSources);
    if (!syncing) {
      pendingImportSources = pendingImportSources.filter(pending => pending.url !== source.url);
      adminStatus.textContent = 'Stopped tracking this wishlist.';
      return;
    }
    if (result.view) displayGifts(result.view);
    const messages = queueImportItems(result, draft, capacity);
    messages.unshift(result.purchasedCount
      ? 'Marked ' + result.purchasedCount + (result.purchasedCount === 1 ? ' gift purchased.' : ' gifts purchased.')
      : 'No purchase marks changed.');
    adminStatus.textContent = messages.join(' ');
  } catch (error) {
    reportAdminError(error, syncing ? 'Couldn’t sync this wishlist. Try again.' : 'Couldn’t stop tracking this wishlist.');
  } finally {
    giftSaveStatus.textContent = '';
    setBusy(false);
    if (adminPanel.open && giftImport.open) reviewImport.focus();
  }
}

reviewImport.addEventListener('click', async () => {
  if (busy || editingGift || !adminToken || !selectedManagedList()) return;
  const importText = importLinks.value.trim();
  let draft;
  let capacity;
  try {
    if (!importText) throw new Error(errors.invalid_import_links);
    draft = readGiftEntry();
    capacity = 25 - pendingGifts.length - (draft ? 1 : 0);
    if (capacity < 1) throw new Error('Save the gifts already queued before importing more.');
  } catch (error) {
    adminStatus.textContent = error.message;
    return;
  }
  setBusy(true);
  adminStatus.textContent = '';
  giftSaveStatus.textContent = 'Reading retailer links…';
  try {
    const result = await request('admin_import_gifts', { adminToken, importText });
    const source = result.importSource;
    if (source && !pendingImportSources.some(pending => pending.url === source.url)) {
      pendingImportSources.push(source);
    }
    const messages = queueImportItems(result, draft, capacity);
    if (source) messages.push('Select Done to save the Amazon link for future syncs.');
    adminStatus.textContent = messages.join(' ');
  } catch (error) {
    reportAdminError(error, 'Couldn’t read these links. Try again or paste individual product links.');
  } finally {
    giftSaveStatus.textContent = '';
    setBusy(false);
  }
});

async function openGiftAdmin(gift, removing) {
  const list = selectedManagedList();
  if (!list || !adminToken || busy) return;
  setBusy(true);
  if (removing) {
    removalHeading.textContent = 'Delete gift?';
    removeMessage.textContent = 'Delete ' + gift.name + ' from ' + list.name + ' and its Google Sheet?';
    confirmRemoval.textContent = 'Delete gift';
    confirmRemoval.hidden = true;
    showRemovalStatus('Checking this gift in Google Sheets…', 'pending');
    removeDialog.showModal();
  }
  try {
    const result = await request('admin_get_gift', {
      ...managedListTarget(list), giftId: gift.id,
    });
    if (removing) {
      removingGift = result;
      showRemovalStatus('');
      confirmRemoval.hidden = false;
    } else {
      editingGift = result;
      resetGiftEntry();
      giftImport.hidden = true;
      queueGift.hidden = true;
      for (const field of ['name', 'link', 'priority', 'price']) {
        addGiftForm.elements[field].value = result.gift[field];
      }
      saveGifts.textContent = 'Save gift';
      showAdminForm(addGiftForm, 'Edit gift', addGiftForm.elements.name);
    }
  } catch (error) {
    if (removing) reportGiftRemovalError(error, 'Couldn’t check this gift. Close this dialog and try again.');
    else reportAdminError(error, 'Couldn’t open this gift. Try again.');
  } finally {
    setBusy(false);
    if (removing && removeDialog.open) cancelRemoval.focus();
    else if (adminPanel.open && !addGiftForm.hidden) addGiftForm.elements.name.focus();
  }
}

addGiftForm.addEventListener('input', () => { pendingGiftId = undefined; });
addGiftForm.addEventListener('submit', async event => {
  event.preventDefault();
  const list = selectedManagedList();
  if (busy || !adminToken || !list) return;
  const existing = editingGift;
  let entries;
  try {
    const current = readGiftEntry();
    entries = current ? [...pendingGifts, current] : pendingGifts;
    if (!entries.length && !pendingImportSources.length) throw new Error(errors.invalid_gift);
    if (entries.length > 25) throw new Error('Only 25 gifts can be saved at once. Remove a pending gift or clear the current entry.');
  } catch (error) {
    adminStatus.textContent = error.message;
    return;
  }
  const batch = entries.length > 1 || pendingImportSources.length > 0 || (!existing && entries[0]?.imported === true);
  const saveLabel = saveGifts.textContent;
  setBusy(true);
  adminStatus.textContent = '';
  saveGifts.textContent = 'Saving…';
  giftSaveStatus.textContent = !entries.length ? 'Saving wishlist links…' :
    batch ? 'Saving ' + entries.length + ' gifts…' : 'Saving gift…';
  try {
    const target = { ...managedListTarget(list), includeView: true };
    const result = batch
      ? await request('admin_add_gifts', { ...target, gifts: entries, importSources: pendingImportSources })
      : await request(existing ? 'admin_edit_gift' : 'admin_add_gift', {
        ...target, ...entries[0], giftId: existing?.gift.id || entries[0].giftId, revision: existing?.revision,
      });
    editingGift = null;
    resetGiftEntry();
    adminPanel.close();
    let message = existing ? 'Gift updated.' : 'Gift added to ' + list.name + '.';
    if (batch) {
      message = result.added + (result.added === 1 ? ' gift added.' : ' gifts added.');
      if (result.skipped) message += ' Skipped ' + result.skipped + (result.skipped === 1 ? ' duplicate.' : ' duplicates.');
      if (result.trackedSources) {
        const tracking = result.trackedSources === 1 ? ' Saved the Amazon wishlist link for future syncs.' : ' Saved the Amazon wishlist links for future syncs.';
        message = entries.length ? message + tracking : tracking.trim();
      }
    }
    showStatus(message);
    try {
      if (result.view) displayGifts(result.view);
      else await loadGifts();
    } catch (error) {
      reportError(error, message + ' Use Refresh to load the updated list.');
    }
  } catch (error) {
    reportAdminError(error, 'Couldn’t save. Try again.');
  } finally {
    giftSaveStatus.textContent = '';
    saveGifts.textContent = saveLabel;
    setBusy(false);
    if (!adminPanel.open) openAddGift.focus();
  }
});

async function refreshAfterManage(message, listId, updatedLists) {
  adminPanel.close();
  showStatus(message);
  try {
    if (updatedLists) managedLists = updatedLists;
    else await loadManagedLists();
    await applyWishlistDirectory(managedLists.map(({ id, name, banner }) => ({ id, name, banner })), false, listId);
  } catch (error) {
    reportAdminError(error, message + ' Use Refresh to load the updated lists.');
  }
}

function showRemovalStatus(message, state = '') {
  removalStatus.classList.toggle('operation-progress', state === 'pending');
  removalStatus.classList.toggle('error', state === 'error');
  removalStatus.textContent = message;
}

function reportGiftRemovalError(error, fallback) {
  if (error.message === 'session_expired' || error.message === 'admin_session_expired') {
    removeDialog.close();
    reportAdminError(error, fallback);
    return;
  }
  const message = error.message === 'gift_changed'
    ? 'This gift changed. Close this dialog and reopen the gift before deleting it.'
    : errors[error.message] || fallback;
  showRemovalStatus(message, 'error');
  if (confirmRemoval.hidden) cancelRemoval.textContent = 'Close';
}

cancelRemoval.addEventListener('click', () => removeDialog.close());
removeDialog.addEventListener('cancel', event => {
  if (busy) event.preventDefault();
});
removeDialog.addEventListener('close', () => {
  removingList = null;
  removingGift = null;
  confirmRemoval.hidden = false;
  cancelRemoval.textContent = 'Cancel';
  showRemovalStatus('');
});
confirmRemoval.addEventListener('click', async () => {
  const gift = removingGift;
  const list = gift ? selectedManagedList() : removingList;
  if (busy || !adminToken || !list) return;
  if (!gift) removeDialog.close();
  setBusy(true);
  try {
    const fields = managedListTarget(list);
    if (gift) {
      confirmRemoval.textContent = 'Deleting…';
      showRemovalStatus('Deleting gift from Google Sheets…', 'pending');
      await request('admin_remove_gift', {
        ...fields, giftId: gift.gift.id, revision: gift.revision,
      });
      gifts = gifts.filter(item => item.id !== gift.gift.id);
      renderGifts();
      showRemovalStatus('Gift deleted.');
      confirmRemoval.hidden = true;
      cancelRemoval.textContent = 'Done';
    } else {
      const result = await request('admin_remove_list', fields);
      await refreshAfterManage('Removed ' + list.name + ' from the wishlist tabs.', undefined, result.managedLists);
    }
  } catch (error) {
    if (gift) {
      confirmRemoval.hidden = error.message !== 'busy';
      confirmRemoval.textContent = 'Delete gift';
      reportGiftRemovalError(error, 'Couldn’t confirm the deletion. Close this dialog and use Refresh to check.');
    } else {
      reportAdminError(error, 'Couldn’t remove the wishlist. Try again.');
    }
  } finally {
    setBusy(false);
    if (gift && removeDialog.open) {
      if (confirmRemoval.hidden) cancelRemoval.focus();
      else confirmRemoval.focus();
    }
  }
});

addListForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || !adminToken) return;
  const fields = Object.fromEntries(new FormData(addListForm));
  setBusy(true);
  adminStatus.textContent = 'Checking and connecting the Sheet…';
  try {
    const previous = editingList;
    const { list, managedLists: updatedLists } = await request(previous ? 'admin_edit_list' : 'admin_add_list', {
      ...fields, adminToken, listId: previous?.id, previous: previous ? JSON.stringify(previous) : undefined,
    });
    if (list.id === selectedList?.id) displayShippingAddress(list.shippingAddress);
    await refreshAfterManage(previous ? 'Saved changes to ' + list.name + '.' : 'Added ' + list.name + ' to the wishlist tabs.', list.id, updatedLists);
  } catch (error) {
    if (error.message === 'list_unavailable') adminStatus.textContent = 'Check the tab name, gift column headers, and Google Sheet sharing.';
    else reportAdminError(error, 'Couldn’t save the wishlist. Try again.');
  } finally {
    setBusy(false);
  }
});

function reportError(error, fallback) {
  if (error.message === 'session_expired') showLocked();
  showStatus(errors[error.message] || fallback, true);
}

async function loadGifts(focusHeading = false) {
  const listId = selectedList?.id;
  // Older Apps Script deployments still need the flag to skip retailer requests.
  const result = await request('list', { listId, skipLookup: true });
  displayGifts(result, focusHeading);
}

function displayGifts(result, focusHeading = false) {
  if (!result.ok) throw new Error(result.code);
  gifts = result.gifts;
  listRevision = result.listRevision;
  displayShippingAddress(result.shippingAddress);
  passphrase.value = '';
  unlockPanel.hidden = true;
  giftsPanel.hidden = false;
  renderGifts();
  finishOpeningWishlist();
  if (focusHeading) giftsHeading.focus();
  if (result.photoRetryDue && selectedList) {
    retryVisibleGiftDetails(selectedList.id, listRevision, gifts);
  }
}

async function retryVisibleGiftDetails(listId, revision, displayedGifts) {
  try {
    const { photos, details } = await request('retry_photos', { listId, listRevision: revision });
    if (gifts !== displayedGifts || listRevision !== revision) return;
    let changed = false;
    for (const gift of displayedGifts) {
      if (details && Object.hasOwn(details, gift.id)) {
        Object.assign(gift, details[gift.id]);
        changed = true;
      } else if (photos && Object.hasOwn(photos, gift.id)) {
        gift.imageUrl = photos[gift.id];
        changed = true;
      }
    }
    if (changed && !busy) renderGifts();
  } catch {
    // Incomplete details can be retried on a later reload.
  }
}

async function openWishlists(focusHeading = false) {
  if (adminToken) {
    try {
      let result;
      try {
        result = await request('admin_open', { adminToken, listId: currentWishlistId() });
      } catch (error) {
        if (error.message !== 'invalid_request') throw error;
        await loadManagedLists();
        return applyWishlistDirectory(managedLists.map(({ id, name, banner }) => ({ id, name, banner })), focusHeading);
      }
      managedLists = result.managedLists;
      return applyWishlistDirectory(result.lists, focusHeading, result.selectedId, result.view);
    } catch (error) {
      if (error.message !== 'admin_session_expired') throw error;
      closeAdmin();
    }
  }
  try {
    const result = await request('open', { listId: currentWishlistId() });
    return applyWishlistDirectory(result.lists, focusHeading, result.selectedId, result.view);
  } catch (error) {
    if (error.message !== 'invalid_request') throw error;
  }
  let directory;
  try {
    directory = await request('directory');
  } catch (error) {
    // Older deployments support the original single-list form.
    if (error.message !== 'invalid_request') throw error;
    lists = [];
    renderWishlistTabs();
    selectWishlist(null);
    return loadGifts(focusHeading);
  }
  return applyWishlistDirectory(directory.lists, focusHeading);
}

function currentWishlistId() {
  if (selectedList) return selectedList.id;
  try {
    return sessionStorage.getItem(selectionStorageKey);
  } catch {
    return undefined;
  }
}

async function applyWishlistDirectory(connectedLists, focusHeading = false, preferredId, view) {
  lists = connectedLists;
  const next = lists.find(list => list.id === (preferredId || currentWishlistId())) || lists[0];
  if (next?.id !== selectedList?.id) clearGifts();
  renderWishlistTabs();
  selectWishlist(next?.id);
  if (next) {
    if (view) return displayGifts(view, focusHeading);
    return loadGifts(focusHeading);
  }

  passphrase.value = '';
  unlockPanel.hidden = true;
  giftsPanel.hidden = false;
  clearGifts();
  empty.textContent = 'No wishlists have been configured yet.';
  empty.hidden = false;
  finishOpeningWishlist();
  if (focusHeading) giftsHeading.focus();
}

async function markPurchased(gift, checkbox) {
  setBusy(true);
  showStatus('Saving purchase…');
  try {
    const result = await request('purchase', { giftId: gift.id, listId: selectedList?.id, listRevision });
    gift.purchased = true;
    renderGifts();
    giftsHeading.focus();
    showStatus(result.alreadyPurchased ? 'This gift was already marked purchased.' : 'Purchase saved.');
  } catch (error) {
    if (error.message === 'list_changed') {
      clearGifts();
      showStatus('This wishlist’s source changed. Refresh before marking a gift purchased.', true);
    } else {
      reportError(error, 'Couldn’t confirm the purchase. Refresh the list or try again.');
    }
  } finally {
    setBusy(false);
    if (checkbox.isConnected && !giftsPanel.hidden) checkbox.focus();
  }
}

unlockForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || !endpoint) return;
  setBusy(true);
  showOpeningStatus();
  try {
    const result = await request('unlock', { passphrase: passphrase.value, includeView: true, listId: currentWishlistId() });
    storeSession(result.token);
    if (result.lists) await applyWishlistDirectory(result.lists, true, result.selectedId, result.view);
    else await openWishlists(true);
  } catch (error) {
    if (unlockPanel.hidden === false) storeSession('');
    reportError(error, 'Couldn’t open the wishlist. Please try again.');
  } finally {
    setBusy(false);
  }
});

refresh.addEventListener('click', async () => {
  if (busy) return;
  setBusy(true);
  showStatus('Refreshing…');
  try {
    await openWishlists();
    showStatus('Wishlist updated.');
  } catch (error) {
    reportError(error, 'Couldn’t refresh the wishlist. Please try again.');
  } finally {
    setBusy(false);
  }
});

async function restoreSession() {
  if (!endpoint) {
    setBusy(false);
    showStatus('The wishlist is waiting for its Google Sheet connection.');
    return;
  }
  try {
    token = sessionStorage.getItem(sessionStorageKey) || '';
  } catch {
    return;
  }
  if (!token) return;
  setBusy(true);
  showOpeningStatus();
  try {
    await openWishlists();
  } catch (error) {
    showLocked(false);
    reportError(error, 'Couldn’t reopen the wishlist. Please enter the passphrase again.');
  } finally {
    setBusy(false);
  }
}

restoreSession();
