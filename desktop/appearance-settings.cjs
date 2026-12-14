const fs = require('node:fs');
const path = require('node:path');

const oneOf = (...values) => value => values.includes(value);
function jsonObject(value) {
  try {
    const parsed = JSON.parse(value);
    return !!parsed && typeof parsed === 'object' && !Array.isArray(parsed);
  } catch { return false; }
}

const schema = {
  'dshw-theme': oneOf('light', 'dark'),
  'dshw-locale': oneOf('zh-CN', 'en'),
  'dshw-display-currency': oneOf('CNY', 'USD'),
  'dshw-bubble-presentation': oneOf('classic', 'quota'),
  'dshw-quota-motion': oneOf('on', 'off'),
  'dshw-quota-reset-format': oneOf('countdown', 'exact', 'both'),
  'dshw-quota-module-styles': jsonObject, // Deprecated, retained only for migration and rollback.
  'dshw-v3-feedback': jsonObject
};

function appearance(values) {
  const result = {};
  for (const [key, validate] of Object.entries(schema)) {
    const value = values?.[key];
    if (typeof value === 'string' && value.length < 1024 * 1024 && validate(value)) result[key] = value;
  }
  return result;
}

// Preserve the old snapshot for rollback. Unknown future formats are read-only.
class AppearanceSettings {
  constructor(directory, legacy) {
    this.file = path.join(directory, 'settings.json');
    this.values = appearance(legacy);
    this.encoded = '';
    try {
      const saved = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      if (saved.schemaVersion !== 1 || !saved.appearance) {
        this.readOnly = true;
        return;
      }
      this.values = appearance(saved.appearance);
      this.encoded = JSON.stringify(this.values);
    } catch (error) {
      if (error.code !== 'ENOENT') this.readOnly = true;
    }
  }

  async save(snapshot) {
    if (this.readOnly) return;
    const values = appearance(snapshot);
    const legacy = 'dshw-quota-module-styles';
    if (this.values[legacy]) values[legacy] = this.values[legacy];
    else delete values[legacy];
    const encoded = JSON.stringify(values);
    if (this.encoded === encoded || (!this.encoded && !Object.keys(values).length)) return;
    const temp = this.file + '.' + process.pid + '.tmp';
    await fs.promises.writeFile(temp, JSON.stringify({ schemaVersion:1, appearance:values }));
    await fs.promises.rename(temp, this.file);
    this.encoded = encoded;
    this.values = values;
  }
}

module.exports = { AppearanceSettings, appearance, schema };
