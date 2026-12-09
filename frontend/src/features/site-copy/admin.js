import { changedSiteCopy, siteCopyFields, siteCopyGroups } from './fields.js';

export function initSiteCopyEditor({ api, getToken, setPublishing }) {
  const form = document.getElementById('siteCopyForm');
  const status = document.getElementById('siteCopyStatus');
  const retry = document.getElementById('reloadSiteCopy');
  const submit = form.querySelector('button[type="submit"]');
  const fields = document.getElementById('siteCopyFields');

  let savedValues = null;
  let loading = false;
  let revision = 0;

  for (const group of siteCopyGroups) {
    const fieldset = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = group.label;
    fieldset.append(legend);
    const groupFields = document.createElement('div');
    groupFields.className = 'copy-field-grid';
    for (const { key, label, maxLength, multiline } of group.fields) {
      const wrapper = document.createElement('label');
      wrapper.textContent = label;
      const input = document.createElement(multiline ? 'textarea' : 'input');
      input.name = key;
      input.maxLength = maxLength;
      input.required = true;
      if (multiline) {
        input.rows = 3;
        wrapper.className = 'copy-field-wide';
      }
      wrapper.append(input);
      groupFields.append(wrapper);
    }
    fieldset.append(groupFields);
    fields.append(fieldset);
  }

  async function load() {
    if (loading || savedValues) return;
    const loadRevision = revision;
    loading = true;
    retry.hidden = true;
    status.textContent = 'Cargando textos…';
    try {
      const values = await api.list();
      if (loadRevision !== revision) return;
      savedValues = values;
      for (const [key, field] of siteCopyFields) {
        form.elements.namedItem(key).value = values.get(key) ?? field.defaultValue;
      }
      form.hidden = false;
      status.textContent = '';
    } catch (error) {
      if (loadRevision !== revision) return;
      status.textContent = error instanceof TypeError ? 'Se interrumpió la conexión.' : error.message;
      retry.hidden = false;
    } finally {
      if (loadRevision === revision) loading = false;
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!savedValues || submit.disabled) return;
    let changes;
    try {
      changes = changedSiteCopy(new FormData(form), savedValues);
    } catch (error) {
      status.textContent = error.message;
      return;
    }
    if (!changes.length) {
      status.textContent = 'Los textos ya están al día.';
      return;
    }

    submit.disabled = true;
    for (const fieldset of fields.children) fieldset.disabled = true;
    setPublishing(true);
    status.textContent = 'Publicando textos…';
    try {
      await api.publish(changes, await getToken());
      for (const { key, value } of changes) {
        savedValues.set(key, value);
        form.elements.namedItem(key).value = value;
      }
      status.textContent = 'Textos publicados. Recarga el sitio para verlos.';
    } catch (error) {
      status.textContent = error instanceof TypeError
        ? 'Se interrumpió la conexión. Intenta publicar de nuevo.'
        : error.message;
    } finally {
      for (const fieldset of fields.children) fieldset.disabled = false;
      submit.disabled = false;
      setPublishing(false);
    }
  });
  retry.addEventListener('click', load);

  function reset() {
    revision++;
    loading = false;
    savedValues = null;
    form.reset();
    form.hidden = true;
    retry.hidden = true;
    status.textContent = '';
  }

  return { load, reset };
}
