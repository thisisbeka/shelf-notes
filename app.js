'use strict';

const $ = id => document.getElementById(id);
const key = 'shelf-notes.v1';
const examples = [
  {title:'Город и тишина', author:'Серия «Архитектура»', pages:240, read:96, notes:[
    {page:24, text:'Нарисовать карту тихих маршрутов от дома до набережной.'},
    {page:83, text:'Сравнить, как меняется восприятие площади в дождь и в солнечный день.'}
  ]},
  {title:'Атлас облаков', author:'Серия «Природа»', pages:168, read:0, notes:[]},
  {title:'Форма и свет', author:'Мастерская печати', pages:182, read:182, notes:[
    {page:145, text:'Попробовать два цвета и оставить больше воздуха вокруг заголовка.'}
  ]},
  {title:'Записки о море', author:'Библиотека путешествий', pages:320, read:43, notes:[]}
];
const states = {planned:'В планах', reading:'Читаю', done:'Прочитано'};
let books = structuredClone(examples);
let index = 0;
let editing;
let draftBook;
try {
  const raw = localStorage.getItem(key);
  if (raw !== null) books = parseLibrary(raw).books;
} catch { $('warning').textContent = 'Журнал недоступен. Показан пример. Проверьте доступ браузера к хранилищу.'; }

function el(tag, text = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function persist(next, selected) {
  const encoded = serialize(next);
  try {
    localStorage.setItem(key, encoded);
    $('warning').textContent = '';
  } catch { $('warning').textContent = 'Браузер не сохранил журнал. Экспортируйте JSON до закрытия страницы.'; }
  books = next;
  index = selected;
  $('message').textContent = '';
}

function showShelf() {
  $('shelf').replaceChildren();
  $('total').textContent = "Всего " + books.length;
  books.forEach((entry, i) => {
    if (!matches(entry, $('search').value, $('filter').value)) return;
    const button = el('button');
    button.setAttribute('aria-pressed', index === i);
    const stripe = el('i');
    stripe.className = 'tone' + i % 4;
    const info = el('span');
    info.append(el('b',entry.title), el('small',states[bookStatus(entry)] + ' · ' + entry.read + ' / ' + entry.pages));
    button.append(stripe, info);
    button.onclick = () => {
      if (index !== i && !discardDraft()) return;
      index = i;
      render();
    };
    $('shelf').append(button);
  });
  if (!$('shelf').childElementCount) $('shelf').textContent = 'Нет совпадений.';
}

function discardDraft() {
  if ($('note').value.trim() && !confirm('Оставить несохранённую заметку? Текст будет удалён.')) return false;
  $('note').value = '';
  return true;
}

function showNotes(entry) {
  $('list').replaceChildren();
  const sorted = [...entry.notes].sort((a,b) => a.page - b.page);
  for (const row of sorted) {
    const card = el('article');
    const remove = el('button','Удалить');
    remove.onclick = () => {
      if (!confirm('Удалить заметку?')) return;
      changeBook({notes:entry.notes.filter(n => n !== row)});
    };
    card.append(el('b','Стр. ' + row.page), el('p',row.text), remove);
    $('list').append(card);
  }
}

function render() {
  showShelf();
  $('detail').hidden = !books.length;
  $('empty').hidden = Boolean(books.length);
  if (!books.length) return;
  const entry = books[index];
  $('heading').textContent = entry.title;
  $('author').textContent = entry.author;
  $('status').textContent = states[bookStatus(entry)];
  $('symbol').textContent = Array.from(entry.title)[0];
  document.querySelector('.cover').className = 'cover tone' + index % 4;
  $('read').max = $('page').max = entry.pages;
  $('read').value = entry.read;
  if (draftBook !== entry || !$('note').value) $('page').value = Math.max(1,entry.read);
  draftBook = entry;
  $('progress').textContent = entry.read + ' из ' + entry.pages + ' стр.';
  const progress = 100 * entry.read / entry.pages;
  document.querySelector('progress').value = progress;
  $('percent').textContent = Math.floor(progress) + '%';
  showNotes(entry);
}

function changeBook(patch) {
  const next = [...books];
  try {
    next[index] = book({...next[index], ...patch});
    if (draftBook === books[index]) draftBook = next[index];
    persist(next, index);
    render();
    return true;
  } catch (error) { $('message').textContent = error.message; return false; }
}

$('advance').onsubmit = event => {
  event.preventDefault();
  changeBook({read:$('read').valueAsNumber});
};
$('finish').onclick = () => changeBook({read:books[index].pages});
$('add-note').onsubmit = event => {
  event.preventDefault();
  const next = {page:$('page').valueAsNumber,text:$('note').value};
  if (changeBook({notes:[...books[index].notes, next]})) {
    $('note').value = '';
    $('page').value = Math.max(1,books[index].read);
  }
};
$('search').oninput = $('filter').onchange = showShelf;

function openEditor(isEdit) {
  editing = isEdit;
  const entry = isEdit ? books[index] : {title:'', author:'', pages:''};
  $('dialog-title').textContent = isEdit ? 'Изменить книгу' : 'Новая книга';
  $('title').value = entry.title;
  $('byline').value = entry.author;
  $('pages').value = entry.pages;
  $('problem').textContent = '';
  $('remove').hidden = !isEdit;
  $('editor').showModal();
}
$('new').onclick = () => openEditor(false);
$('edit').onclick = () => openEditor(true);
$('close').onclick = () => $('editor').close();
$('save-book').onsubmit = event => {
  event.preventDefault();
  const next = [...books];
  const at = editing ? index : books.length;
  try {
    const base = editing ? books[index] : {notes:[],read:0};
    next[at] = book({...base, title:$('title').value, author:$('byline').value, pages:$('pages').valueAsNumber});
    if (!editing && !discardDraft()) return;
    persist(next, at);
    $('editor').close();
    resetView();
  } catch (error) { $('problem').textContent = error.message; }
};
$('remove').onclick = () => {
  if (!confirm('Удалить книгу вместе с её заметками и черновиком?')) return;
  $('note').value = '';
  persist(books.filter((_,i)=>i!==index),0);
  $('editor').close();
  resetView();
};

function resetView() {
  $('search').value = '';
  $('filter').value = 'all';
  render();
}

function replaceAll(next) {
  if (!confirm('Заменить текущий журнал и черновик? Для резервной копии сначала экспортируйте JSON.')) return;
  persist(next,0);
  $('note').value = '';
  resetView();
}
$('clear').onclick = () => replaceAll([]);
$('demo').onclick = () => replaceAll(structuredClone(examples));
$('file').onchange = async () => {
  const file = $('file').files[0];
  if (!file) return;
  $('file').value = '';
  try {
    if (file.size > maxBytes) throw Error('Файл превышает 2 МиБ.');
    replaceAll(parseLibrary(await file.text()).books);
  } catch (error) { $('message').textContent = error.message; }
};
$('export').onclick = () => {
  const link = document.createElement('a');
  link.download = 'shelf-notes.json';
  link.href = URL.createObjectURL(new Blob([serialize(books)], {type:'application/json'}));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href),30000);
};
render();
