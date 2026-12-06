const test = require('node:test');
const assert = require('node:assert/strict');
const {book, note, bookStatus, matches, parseLibrary, serialize} = require('./library');
const entry = {title:'Свет',author:'Серия о городе',pages:214,read:33,
  notes:[{page:31,text:'Ёлки у реки'}]};

test('status follows progress in both directions', () => {
  assert.equal(bookStatus(entry),'reading');
  assert.equal(bookStatus({...entry,read:0}),'planned');
  assert.equal(bookStatus({...entry,read:214}),'done');
});
test('case-insensitive title, author and note search with е and ё', () => {
  for (const query of ['СВЕТ','ГОРОДЕ',' елки ']) assert.ok(matches(entry,query,'all'));
  assert.equal(matches(entry,'у реки','done'),false);
});
test('roundtrip preserves text and discards unrecognized fields', () => {
  const encoded = serialize([{...entry,unexpected:true}]);
  assert.deepEqual(parseLibrary('\uFEFF'+encoded).books,[entry]);
  assert.deepEqual(parseLibrary(serialize([])).books,[]);
});
test('reject fractional or invalid page progress', () => {
  for (const read of [-1,0.5,215,NaN,null,'30']) assert.throws(() => book({...entry,read}));
  assert.throws(() => note({page:0,text:'1'},10));
  assert.throws(() => note({page:1,text:'  '},10));
});
test('shrinking a book below any note page fails', () => {
  assert.throws(() => book({...entry,pages:30,read:0}));
});
test('reject unknown schemas, excessive lengths and broken JSON', () => {
  for (const raw of ['{','null','{"version":2,"books":[]}', ' '.repeat(2100000)]) {
    assert.throws(() => parseLibrary(raw));
  }
  assert.throws(() => serialize(Array(501).fill(entry)));
  assert.throws(() => serialize([{...entry,title:'x'.repeat(141)}]));
});
test('a single invalid book invalidates entire import', () => {
  const encoded = JSON.stringify({version:1,books:[entry,{...entry,pages:-1}]});
  assert.throws(() => parseLibrary(encoded));
});
