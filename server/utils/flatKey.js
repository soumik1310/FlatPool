// "A-102", "a 102" and "A102" are the same flat. Separators between two digits are kept ("1-12" is not "11-2").
module.exports = (flat = '') =>
  flat.trim().toUpperCase().replace(/(?<=[A-Z])[\s\-/]+(?=\d)|(?<=\d)[\s\-/]+(?=[A-Z])/g, '');
