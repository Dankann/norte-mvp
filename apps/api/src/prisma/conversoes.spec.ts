import { Prisma } from '../generated/prisma/client.js';
import { gravarCentavos, gravarData, lerCentavos, lerData } from './conversoes.js';

describe('conversões do repository', () => {
  it('lê decimal(14,2) do Prisma como centavos inteiros', () => {
    expect(lerCentavos(new Prisma.Decimal('1840.00'))).toBe(184000);
    expect(lerCentavos(new Prisma.Decimal('0.1'))).toBe(10);
    expect(lerCentavos(new Prisma.Decimal('-569.80'))).toBe(-56980);
  });

  it('grava centavos como texto decimal com duas casas', () => {
    expect(gravarCentavos(18990)).toBe('189.90');
  });

  it('lê e grava coluna date sem deslocar o dia', () => {
    expect(lerData(gravarData('2027-02-28'))).toBe('2027-02-28');
  });
});
