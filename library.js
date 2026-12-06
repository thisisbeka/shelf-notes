'use strict';

const maxBytes = 2 * 1024 * 1024;
function field(text, max, optional = false) {
  if (typeof text !== 'string' || (!optional && !text.trim()) || text.length > max) {
    throw Error('Пустой или слишком длинный текст.');
  }
  return text.trim();
}

function integer(n, from, to) {
  if (!Number.isInteger(n) || n < from || n > to) throw Error('Номер страницы вне границ книги.');
  return n;
}

function note(value, pages) {
  if (!value || typeof value !== 'object') throw Error('Повреждена заметка.');
  return {page: integer(value.page, 1, pages), text: field(value.text, 4000)};
}

function book(value) {
  if (!value || !Array.isArray(value.notes) || value.notes.length > 300) {
    throw Error('Для одной книги допускается до 300 заметок.');
  }
  const pages = integer(value.pages, 1, 100000);
  return {
    title: field(value.title, 140),
    author: field(value.author, 100, true),
    pages,
    read: integer(value.read, 0, pages),
    notes: value.notes.map(entry => note(entry, pages))
  };
}

function normalize(data) {
  if (!data || data.version !== 1 || !Array.isArray(data.books) || data.books.length > 500) {
    throw Error('Ожидается журнал версии 1, до 500 книг.');
  }
  return {version:1, books:data.books.map(book)};
}

function sizeCheck(text) {
  if (new TextEncoder().encode(text).length > maxBytes) throw Error('Размер журнала превышает 2 МиБ.');
  return text;
}

function parseLibrary(text) {
  let data;
  sizeCheck(text);
  try { data = JSON.parse(text.replace(/^\uFEFF/, '')); }
  catch { throw Error('Не удалось прочитать JSON.'); }
  return normalize(data);
}

function serialize(books) {
  return sizeCheck(JSON.stringify(normalize({version:1, books})));
}

function bookStatus(entry) {
  if (entry.read === entry.pages) return 'done';
  return entry.read ? 'reading' : 'planned';
}

function matches(entry, query, filter) {
  if (filter !== 'all' && filter !== bookStatus(entry)) return false;
  const fold = s => s.toLowerCase().replaceAll('ё', 'е');
  const target = fold(query.trim());
  return [entry.title, entry.author, ...entry.notes.map(n => n.text)]
    .some(value => fold(value).includes(target));
}

if (typeof module !== 'undefined') module.exports = {book, note, bookStatus, matches, parseLibrary, serialize};
