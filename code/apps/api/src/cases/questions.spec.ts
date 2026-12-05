import { suggestedQuestions } from './questions.js';

describe('suggestedQuestions', () => {
  it('asks one question per private detail that the item has', () => {
    expect(
      suggestedQuestions({ marks: 'Autocolante azul', serialNumber: 'SN-1' }),
    ).toEqual([
      'Tem alguma marca, autocolante ou risco? Descreva-o.',
      'Sabe o número de série ou outro código do objeto?',
    ]);
  });

  it('asks a generic question when the item has no private details', () => {
    expect(suggestedQuestions({})).toEqual([
      'Descreva o objeto com pormenor: o que tem de diferente de outros iguais?',
    ]);
  });

  it('never gives away the answer', () => {
    const details = {
      marks: 'Autocolante azul',
      contents: 'Cartão de estudante',
      serialNumber: 'SN-12345',
    };
    const questions = suggestedQuestions(details).join(' ');

    expect(questions).not.toContain('azul');
    expect(questions).not.toContain('Cartão de estudante');
    expect(questions).not.toContain('SN-12345');
  });
});
