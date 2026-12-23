/* Recursive structured renderer for canned artifact objects.
   Replaces raw JSON dumps with humanized labels and inline nesting. */

/* Tokens that should render uppercase if they appear as a field-name word.
   Domain abbreviations + common technical acronyms. */
const ABBREVS = new Set([
  'id', 'ids',
  'sla', 'eop', 'mems', 'vfd', 'pdu', 'ir', 'kpi', 'ip', 'url',
  'json', 'png', 'jpg', 'log',
]);

function humanizeKey(key) {
  if (!key || typeof key !== 'string') return String(key);
  /* Split on camelCase boundaries, then on _ or -, drop empties. */
  const words = key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_\-]+/g, ' ')
    .trim()
    .split(/\s+/);

  return words
    .map(w => {
      const lower = w.toLowerCase();
      if (ABBREVS.has(lower)) return w.toUpperCase();
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

function isComplex(v) {
  return (typeof v === 'object' && v !== null);
}

function isObjectArray(arr) {
  return Array.isArray(arr) && arr.length > 0 && arr.every(x => isComplex(x) && !Array.isArray(x));
}

function formatPrimitive(value) {
  if (value === null || value === undefined || value === '') {
    return <span className="art-val art-val--null">—</span>;
  }
  if (typeof value === 'boolean') {
    return (
      <span className={`art-val art-val--bool art-val--${value ? 'true' : 'false'}`}>
        {value ? 'Yes' : 'No'}
      </span>
    );
  }
  if (typeof value === 'number') {
    return <span className="art-val art-val--num">{value}</span>;
  }
  /* String: detect timestamps and render slightly differently. */
  if (typeof value === 'string') {
    const isIso = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(value);
    return (
      <span className={`art-val art-val--str${isIso ? ' art-val--time' : ''}`}>
        {value}
      </span>
    );
  }
  return <span className="art-val">{String(value)}</span>;
}

function ArtifactValue({ value, depth }) {
  if (!isComplex(value)) {
    return formatPrimitive(value);
  }
  if (Array.isArray(value)) {
    if (value.length === 0) {
      return <span className="art-val art-val--null">(empty)</span>;
    }
    /* Array of primitives → bulleted list. */
    if (!isObjectArray(value)) {
      return (
        <ul className="art-list">
          {value.map((item, i) => (
            <li key={i}>
              {isComplex(item)
                ? <ArtifactObject obj={item} depth={depth + 1} />
                : formatPrimitive(item)}
            </li>
          ))}
        </ul>
      );
    }
    /* Array of objects → indented sub-objects, numbered. */
    return (
      <ol className="art-list art-list--objects">
        {value.map((item, i) => (
          <li key={i} className="art-list__item">
            <ArtifactObject obj={item} depth={depth + 1} />
          </li>
        ))}
      </ol>
    );
  }
  /* Plain object → recurse. */
  return <ArtifactObject obj={value} depth={depth + 1} />;
}

function ArtifactObject({ obj, depth }) {
  return (
    <dl className={`art-obj depth-${Math.min(depth, 4)}`}>
      {Object.entries(obj).map(([key, value]) => {
        const block = isComplex(value);
        return (
          <div className={`art-row ${block ? 'art-row--block' : 'art-row--inline'}`} key={key}>
            <dt className="art-key">{humanizeKey(key)}</dt>
            <dd className="art-value-cell">
              <ArtifactValue value={value} depth={depth} />
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export function ArtifactRenderer({ body }) {
  if (!isComplex(body)) {
    return <div className="art-empty">No artifact data</div>;
  }
  return (
    <div className="art-root">
      <ArtifactObject obj={body} depth={0} />
    </div>
  );
}
