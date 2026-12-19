/** Erro de entrada com o nome do campo, para a interface mostrar a mensagem junto dele. */
export class InputError extends Error {
  /**
   * @param {string} field nome do campo do formulário
   * @param {string} message mensagem em português para a pessoa usuária
   */
  constructor(field, message) {
    super(message);
    this.name = 'InputError';
    this.field = field;
  }
}
