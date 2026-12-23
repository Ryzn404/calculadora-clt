/**
 * Aba indicada pelo endereço (#rescisao), ou null quando o hash é outra âncora (#conteudo).
 * @param {string} hash
 * @param {string[]} tabIds
 * @returns {string|null}
 */
export function tabFromHash(hash, tabIds) {
  const id = hash.replace(/^#/, '');
  return tabIds.includes(id) ? id : null;
}
