const categories = {
  clothing: {
    options: { tops: 'Top', bottoms: 'Bottoms', dresses: 'Dress', outwear: 'Outerwear' },
    hint: 'Use a clear photo of one garment, ideally on a plain background.',
  },
  jewelry: {
    options: { necklaces: 'Necklace', earrings: 'Earrings', braceles: 'Bracelet' },
    hint: 'Show the jewelry clearly. Use a photo with the relevant part of your face, neck or wrist visible.',
  },
  bag: {
    options: { bags: 'Bag' },
    hint: 'Choose a photo that shows the bag and its handles or strap.',
  },
};

const byId = id => document.getElementById(id);
const form = byId('try-on');
const person = byId('person');
const product = byId('product');
const secondProduct = byId('second-product');
const style = byId('style');
const secondStyle = byId('second-style');
const primaryItem = byId('primary-item');
const secondaryItem = byId('secondary-item');
const secondPanel = byId('second-item-panel');
const unlock = byId('preview-unlock');
const accessStatus = byId('preview-access-status');
const hosted = byId('hosted-access');
const photoConsent = byId('photo-consent');
const keepPose = byId('keep-pose');
const status = byId('status');
const generate = byId('generate');
const cancel = byId('cancel');
const generated = byId('generated');
const download = byId('download');
const secondDownload = byId('second-download');
const secondGenerated = byId('second-generated');
const pictureUrls = new Map();
const validatedFiles = new Map();
const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const maxFileBytes = 8 * 1024 * 1024;
const minSide = 256;
const maxSide = 2048;
let activeJob;
let retrySecond = false;
let authorized = false;
let canCompare = !hosted;
let remaining = Infinity;

function setAccess(state, message = '') {
  if (hosted) {
    canCompare = Boolean(state.paid);
    remaining = state.remaining ?? 0;
    authorized = state.ready && state.authorized && remaining > 0;
    document.querySelector('.workbench').hidden = !state.ready || !state.authorized;
    byId('hosted-actions').hidden = !state.ready;
    byId('hosted-sign-in').hidden = Boolean(state.authorized);
    byId('hosted-upgrade').hidden = !state.authorized || remaining > 0;
    hosted.textContent = message || (!state.ready ? 'AI try-on is temporarily unavailable. Browse the examples below.'
      : !state.authorized ? 'Sign in with Google to try one look for free.'
      : `${remaining} ${remaining === 1 ? 'credit' : 'credits'} left. Keep your pose for 1 credit or use an automatic pose for 2 credits on a paid plan.`);
    secondPanel.hidden = !canCompare;
    secondProduct.disabled = secondPanel.hidden;
    if (!canCompare || remaining < 2) keepPose.checked = true;
    adjustPairPose();
    byId('inputs').disabled = !authorized || Boolean(activeJob);
    generate.disabled = !authorized || Boolean(activeJob);
    return;
  }
  authorized = state.ready && state.authorized;
  unlock.hidden = !state.ready || authorized;
  byId('inputs').disabled = !authorized || Boolean(activeJob);
  generate.disabled = !authorized || Boolean(activeJob);
  accessStatus.textContent = message || (!state.ready ? 'Try-on is paused while image safety checks are being configured.' : '');
  accessStatus.hidden = !accessStatus.textContent;
}

async function checkAccess() {
  try {
    const response = await fetch('./api/session');
    if (!response.ok) throw new Error();
    setAccess(await response.json());
  } catch {
    setAccess({ ready: false }, hosted ? '' : 'The local try-on service is unavailable.');
  }
}

unlock?.addEventListener('submit', async event => {
  event.preventDefault();
  const key = byId('preview-key');
  const button = unlock.querySelector('button');
  button.disabled = true;
  try {
    const response = await fetch('./api/session', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: key.value });
    key.value = '';
    if (!response.ok) throw new Error((await response.json()).error.message);
    await checkAccess();
    if (authorized) person.focus();
  } catch (error) {
    setAccess({ ready: true, authorized: false }, error.message || 'Could not unlock the preview.');
  } finally {
    key.value = '';
    button.disabled = false;
  }
});

const categoryFor = type => Object.keys(categories).find(key => Object.hasOwn(categories[key].options, type));
const itemLabel = index => 'Item ' + String.fromCharCode(65 + Number(index));
const validLength = value => Number.isFinite(value) && value > 0 && value <= 400;
const comparison = readComparison(location.hash);
const importedKind = comparison && tryOnType(comparison.kind) ? kinds[comparison.kind] : null;
const importedCategory = importedKind && categoryFor(tryOnType(comparison.kind));
const selectedIndex = comparison?.active;
const importedItems = importedKind ? comparison.items.slice(0, comparison.kind === 'necklace' ? 3 : 2) : [];

if (importedKind) {
  const specList = byId('imported-specs');
  const unit = comparison.unit === 'in' ? 'in' : 'cm';
  const measure = value => Number((unit === 'in' ? value / 2.54 : value).toFixed(2)) + ' ' + unit;
  for (const [index, item] of importedItems.entries()) {
    const fields = importedKind.fields.flatMap(([key, label]) => {
      if (!validLength(item?.[key])) return [];
      const max = comparison.kind === 'bag' && item[strapRangeKeys[key]];
      const range = validLength(max) && max > item[key] ? ' – ' + measure(max) : '';
      return [label + ' ' + measure(item[key]) + range];
    });
    const row = document.createElement('li');
    row.textContent = itemLabel(index) + ' · ' + (fields.join(' · ') || 'No dimensions entered');
    specList.append(row);
    primaryItem.add(new Option(itemLabel(index), String(index)));
  }
  if (Number.isInteger(selectedIndex) && selectedIndex >= 0 && selectedIndex < importedItems.length) {
    primaryItem.value = String(selectedIndex);
  }
  const toolPath = '/' + importedKind.path + '/';
  const from = [toolPath, '/compare/', ...(comparison.kind === 'bag' ? ['/'] : [])].includes(comparison.source)
    ? comparison.source : toolPath;
  const { profile, source, ...state } = comparison;
  byId('return-comparison').href = from + comparisonHash(state);
  byId('imported-comparison').hidden = false;
}

function activeCategory() {
  return categories[form.elements.category.value];
}

function setStatus(message = '', error = false) {
  status.textContent = message;
  status.toggleAttribute('data-error', error);
}

function showPicture(element, blob) {
  if (pictureUrls.has(element)) {
    URL.revokeObjectURL(pictureUrls.get(element));
    pictureUrls.delete(element);
  }
  element.hidden = !blob;
  if (!blob) return element.removeAttribute('src');
  const url = URL.createObjectURL(blob);
  pictureUrls.set(element, url);
  element.src = url;
  return url;
}

function clearResult() {
  retrySecond = false;
  showPicture(generated, null);
  showPicture(secondGenerated, null);
  byId('second-result').hidden = true;
  byId('first-result-caption').textContent = 'AI try-on';
  secondDownload.removeAttribute('href');
  byId('result-empty').hidden = false;
  download.hidden = true;
  download.removeAttribute('href');
  setStatus();
}

function fillTypes(select, options) {
  select.replaceChildren(...Object.entries(options).map(([value, label]) => new Option(label, value)));
}

function typeForItem(index) {
  const garment = importedItems[index]?.type;
  return tryOnType(comparison.kind, Object.hasOwn(garmentTypes, garment) ? garment : comparison.view);
}

function adjustPairPose() {
  const pair = !secondProduct.disabled && secondProduct.files.length > 0;
  byId('remove-second-photo').hidden = !pair;
  if (pair) keepPose.checked = true;
  keepPose.disabled = pair || (Boolean(hosted) && (!canCompare || remaining < 2));
}

function selectComparisonItem() {
  style.value = typeForItem(primaryItem.value);
  const previous = secondaryItem.value;
  secondaryItem.replaceChildren(...importedItems.flatMap((_, index) => String(index) === primaryItem.value
    ? [] : [new Option(itemLabel(index), String(index))]));
  if (Array.from(secondaryItem.options).some(option => option.value === previous)) secondaryItem.value = previous;
  secondStyle.value = typeForItem(secondaryItem.value);
  clearResult();
}

function selectCategory() {
  const category = activeCategory();
  fillTypes(style, category.options);
  fillTypes(secondStyle, category.options);
  byId('product-hint').textContent = category.hint;
  const showImported = importedCategory === form.elements.category.value;
  byId('primary-item-field').hidden = !showImported || importedItems.length < 2;
  const canImportSecond = showImported && importedItems.length >= 2;
  secondPanel.hidden = !canCompare || (!hosted && !canImportSecond);
  secondProduct.disabled = secondPanel.hidden;
  byId('secondary-item-field').hidden = !canImportSecond;
  byId('second-style-field').hidden = canImportSecond && form.elements.category.value !== 'clothing';
  adjustPairPose();
  if (showImported) selectComparisonItem();
  clearResult();
}

function watchImage(input, preview, companion, companionHiddenWithImage) {
  input.addEventListener('change', async () => {
    const file = input.files[0];
    validatedFiles.delete(input);
    clearResult();
    let error = file && (!allowedTypes.has(file.type) || file.size > maxFileBytes)
      ? 'Choose a JPG, PNG or WebP image up to 8 MB.' : '';
    let prepared = file;
    input.setCustomValidity(error);
    if (file && !error) {
      try {
        const bitmap = await createImageBitmap(file);
        try {
          const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
          const width = Math.round(bitmap.width * scale);
          const height = Math.round(bitmap.height * scale);
          if (Math.min(width, height) < minSide) {
            error = 'Choose a photo with both sides at least 256 pixels after resizing.';
          } else if (scale < 1 || hosted) {
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const context = canvas.getContext('2d');
            context.fillStyle = '#fff';
            context.fillRect(0, 0, width, height);
            context.drawImage(bitmap, 0, 0, width, height);
            const resized = await new Promise(resolve => canvas.toBlob(resolve, hosted ? 'image/jpeg' : 'image/webp', 0.92));
            if (!resized || resized.size > (hosted ? 4 * 1024 * 1024 : maxFileBytes)) throw new Error('Could not resize the photo.');
            prepared = new File([resized], hosted ? 'reference.jpg' : 'reference.webp', { type: resized.type });
          }
        } finally {
          bitmap.close();
        }
      } catch {
        error = 'This image could not be opened. Choose another photo.';
      }
    }
    if (input.files[0] !== file) return;
    input.setCustomValidity(error);
    const image = error ? null : file;
    if (image) validatedFiles.set(input, { selected: file, prepared });
    showPicture(preview, image);
    companion.hidden = companionHiddenWithImage ? Boolean(image) : !image;
    if (input === product) byId('product-name').textContent = image?.name ?? '';
    if (input === secondProduct) byId('second-product-name').textContent = image?.name ?? '';
    clearResult();
    if (error) input.reportValidity();
  });
}

form.querySelectorAll('[name="category"]').forEach(input => input.addEventListener('change', selectCategory));
style.addEventListener('change', clearResult);
secondStyle.addEventListener('change', clearResult);
primaryItem.addEventListener('change', selectComparisonItem);
secondaryItem.addEventListener('change', () => {
  secondStyle.value = typeForItem(secondaryItem.value);
  clearResult();
});
keepPose.addEventListener('change', clearResult);
watchImage(person, byId('person-preview'), byId('person-empty'), true);
watchImage(product, byId('product-preview'), byId('product-thumb'), false);
watchImage(secondProduct, byId('second-product-preview'), byId('second-product-thumb'), false);
secondProduct.addEventListener('change', adjustPairPose);
byId('remove-second-photo').addEventListener('click', () => {
  secondProduct.value = '';
  secondProduct.dispatchEvent(new Event('change'));
  secondProduct.focus();
});
secondProduct.addEventListener('invalid', () => { secondPanel.open = true; });
cancel.addEventListener('click', () => activeJob?.abort());

async function identicalPhotos(first, second) {
  if (!second || first.size !== second.size) return false;
  const [a, b] = await Promise.all([first, second].map(async file => new Uint8Array(await file.arrayBuffer())));
  return a.every((byte, index) => byte === b[index]);
}

async function renderTryOn(job, item, target, link, name) {
  const payload = new FormData();
  payload.set('person', job.person);
  payload.set('product', item.file);
  payload.set('clothType', item.type);
  payload.set('consent', '1');
  if (job.keepPose) payload.set('keepPose', keepPose.value);
  const reply = await fetch('./api/generate', { method: 'POST', body: payload, signal: job.signal });
  if (!reply.ok) {
    const data = await reply.json().catch(() => null);
    if (reply.status === 401) setAccess({ ready: true, authorized: false }, hosted ? 'Sign in again to continue.' : 'Your preview session expired. Unlock it to continue.');
    throw new Error(data?.error?.message || 'Image generation failed.');
  }
  const blob = await reply.blob();
  job.signal.throwIfAborted();
  if (!blob.size) throw new Error('The provider returned an empty image.');
  const bitmap = await createImageBitmap(blob);
  bitmap.close();
  job.signal.throwIfAborted();
  link.href = showPicture(target, blob);
  link.download = name + '.' + (blob.type === 'image/jpeg' ? 'jpg' : blob.type.split('/')[1]);
  link.hidden = false;
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (activeJob || !authorized || !photoConsent.checked) return;
  const second = !secondProduct.disabled && secondProduct.files[0];
  if (second && !retrySecond && remaining < 2) {
    setStatus('You need 2 credits to compare two product photos.', true);
    return;
  }
  const inputs = second ? [person, product, secondProduct] : [person, product];
  if (inputs.some(input => !validatedFiles.has(input) || validatedFiles.get(input).selected !== input.files[0])) {
    setStatus('Wait for your photos to finish loading and try again.', true);
    return;
  }
  const controller = new AbortController();
  const job = {
    person: validatedFiles.get(person).prepared,
    first: { file: validatedFiles.get(product).prepared, type: style.value, label: importedCategory === form.elements.category.value ? itemLabel(primaryItem.value) : '' },
    second: second && { file: validatedFiles.get(secondProduct).prepared, type: secondStyle.value,
      label: byId('secondary-item-field').hidden ? 'Second item' : itemLabel(secondaryItem.value) },
    keepPose: keepPose.checked || Boolean(second),
    signal: controller.signal,
  };
  activeJob = controller;
  byId('inputs').disabled = true;
  generate.disabled = true;
  cancel.hidden = false;
  byId('results').setAttribute('aria-busy', 'true');
  if (!retrySecond) clearResult();
  try {
    const duplicate = second && await identicalPhotos(product.files[0], second);
    if (!retrySecond) {
      setStatus(job.keepPose ? 'Generating your try-on…' : 'Generating your try-on and applying the pose…');
      await renderTryOn(job, job.first, generated, download, 'size-on-me-try-on');
      byId('first-result-caption').textContent = job.first.label || 'AI try-on';
      byId('result-empty').hidden = true;
    }
    if (job.second && !duplicate) {
      retrySecond = true;
      setStatus('Generating ' + job.second.label.toLowerCase() + '…');
      await renderTryOn(job, job.second, secondGenerated, secondDownload, 'size-on-me-second-try-on');
      byId('second-result-caption').textContent = job.second.label;
      byId('second-result').hidden = false;
    }
    retrySecond = false;
    setStatus(duplicate ? 'Both uploads use the same photo. One preview is ready.' : 'Your preview is ready.');
  } catch (error) {
    const message = job.signal.aborted ? 'Generation canceled.' : error.message;
    setStatus(retrySecond ? message + ' The first preview is ready. Generate again to retry the second photo.' : message, !job.signal.aborted);
  } finally {
    activeJob = undefined;
    byId('inputs').disabled = !authorized;
    generate.disabled = !authorized;
    cancel.hidden = true;
    byId('results').removeAttribute('aria-busy');
    if (hosted) await checkAccess();
    if (authorized) generate.focus();
  }
});

const requestedType = new URLSearchParams(location.search).get('type');
const initialCategory = importedCategory || categoryFor(requestedType);
if (initialCategory) form.elements.category.value = initialCategory;
selectCategory();
if (!importedKind && initialCategory) style.value = requestedType;
void checkAccess();

import { garmentTypes, kinds, strapRangeKeys } from '/model.mjs';
import { comparisonHash, readComparison, tryOnType } from '/try-on-context.mjs';

