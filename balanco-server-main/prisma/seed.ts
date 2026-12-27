import { PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function upsertUsers(passwordHash: string) {
  return Promise.all([
    prisma.user.upsert({
      where: { email: 'admin@farmaponte.com.br' },
      update: {},
      create: {
        name: 'Administrador',
        email: 'admin@farmaponte.com.br',
        passwordHash,
        role: UserRole.ADMIN,
      },
    }),
    prisma.user.upsert({
      where: { email: 'operador@farmaponte.com.br' },
      update: {},
      create: {
        name: 'Operador',
        email: 'operador@farmaponte.com.br',
        passwordHash,
        role: UserRole.OPERATOR,
      },
    }),
    prisma.user.upsert({
      where: { email: 'operador2@farmaponte.com.br' },
      update: {},
      create: {
        name: 'Operador Tester',
        email: 'operador2@farmaponte.com.br',
        passwordHash,
        role: UserRole.OPERATOR,
      },
    }),
    prisma.user.upsert({
      where: { email: 'auditor@farmaponte.com.br' },
      update: {},
      create: {
        name: 'Auditor',
        email: 'auditor@farmaponte.com.br',
        passwordHash,
        role: UserRole.AUDITOR,
      },
    }),
  ]);
}

async function upsertStores() {

  const stores = [
    { code: '1', name: 'APARECIDA - SOROCABA / SP' },
    { code: '4', name: 'AV. SÃO PAULO - SOROCABA / SP' },
    { code: '5', name: 'PQ. VITÓRIA RÉGIA - SOROCABA / SP' },
    { code: '6', name: 'CENTRO - ARAÇOIABA DA SERRA / SP' },
    { code: '7', name: 'VL. HELENA - SOROCABA / SP' },
    { code: '8', name: 'PÇA. HEITOR BOCCATO - SÃO ROQUE / SP' },
    { code: '10', name: 'ÉDEN - SOROCABA / SP' },
    { code: '11', name: 'JD. LUCILA - TATUÍ / SP' },
    { code: '12', name: 'PIAZZA DI ROMA - SOROCABA / SP' },
    { code: '13', name: 'AV. IPANEMA - SOROCABA / SP' },
    { code: '14', name: 'PÇA. PR. KENNEDY - CERQUILHO / SP' },
    { code: '15', name: 'PQ. SÃO BENTO - SOROCABA / SP' },
    { code: '16', name: 'R. DR. ÁLVARO SOARES - SOROCABA / SP' },
    { code: '17', name: 'JULIO DE MESQUITA - SOROCABA / SP' },
    { code: '18', name: 'VILA LUCY - SOROCABA / SP' },
    { code: '19', name: 'VL. BARÃO - SOROCABA / SP' },
    { code: '20', name: 'AV. ITAVUVU - SOROCABA / SP' },
    { code: '21', name: 'LARGO DO DIVINO - SOROCABA / SP' },
    { code: '22', name: 'PEREQUÊ - CARAGUATATUBA / SP' },
    { code: '23', name: 'WANEL VILLE - SOROCABA / SP' },
    { code: '24', name: 'VOTORANTIM - CHÁCARA ONDINA / SP' },
    { code: '25', name: 'COMENDADOR PARADA - PIEDADE / SP' },
    { code: '26', name: 'SOROCABA SHOPPING / SP' },
    { code: '27', name: 'CENTRO - MAIRINQUE / SP' },
    { code: '28', name: 'LUIZ DO PATROCÍNIO - VOTORANTIM / SP' },
    { code: '29', name: 'CEL. EUGÊNIO MOTTA - BOITUVA / SP' },
    { code: '30', name: 'VILA HELENA II - SOROCABA / SP' },
    { code: '31', name: 'LIMÃO - SÃO PAULO / SP' },
    { code: '32', name: 'AV. PAULISTA - SÃO PAULO / SP' },
    { code: '33', name: 'CENTRO - PORTO FELIZ / SP' },
    { code: '34', name: 'CENTRO - ITAPETININGA / SP' },
    { code: '35', name: 'VL. LEONOR - ITAPETININGA / SP' },
    { code: '36', name: 'CENTRO - IBIÚNA / SP' },
    { code: '37', name: 'JD. PROGRESSO - ALUMÍNIO / SP' },
    { code: '39', name: 'PQ. PAINEIRAS - SOROCABA / SP' },
    { code: '40', name: 'PONTAL STA. MARINA - CARAGUATATUBA / SP' },
    { code: '41', name: 'CENTRO - ITAPEVA / SP' },
    { code: '42', name: 'VISCONDE DO RIO BRANCO - SOROCABA / SP' },
    { code: '43', name: 'SÃO CAMILO - ITU / SP' },
    { code: '45', name: 'BUTANTÃ - SÃO PAULO / SP' },
    { code: '47', name: 'MASSAGUAÇU - CARAGUATATUBA / SP' },
    { code: '48', name: 'TAUSTE DOM PEDRO - CAMPINAS / SP' },
    { code: '49', name: 'METRÔ GIOVANE - SÃO PAULO / SP' },
    { code: '50', name: 'CIDADE NOVA I - ITU / SP' },
    { code: '52', name: 'JACARÉ - CABREÚVA /SP' },
    { code: '53', name: 'VL. ANGÉLICA - SOROCABA / SP' },
    { code: '56', name: 'AV. OTAVIANO - ITU / SP' },
    { code: '57', name: 'CENTRAL PARQUE - SOROCABA / SP' },
    { code: '58', name: 'PÇA. CEL. JOÃO ROSA - PIEDADE / SP' },
    { code: '59', name: 'ÉDEN - SOROCABA / SP' },
    { code: '60', name: 'JD. SONTAG - SALTO / SP' },
    { code: '61', name: 'ROLDÃO - FRANCO DA ROCHA / SP' },
    { code: '62', name: 'SANTA TEREZA - PORTO FELIZ / SP' },
    { code: '63', name: 'CENTRO - VOTORANTIM / SP' },
    { code: '64', name: 'AV. DOM AGUIRRE - SOROCABA / SP' },
    { code: '65', name: 'MANOEL HÍPOLITO DO RÊGO - BERTIOGA / SP' },
    { code: '66', name: 'CAJURU DO SUL - SOROCABA / SP' },
    { code: '67', name: 'CH. SOLAR - SANTANA DE PARNAÍBA - SP' },
    { code: '69', name: 'BRIGADEIRO TOBIAS - SOROCABA/SP' },
    { code: '70', name: 'AV. JOÃO PILON - CERQUILHO / SP' },
    { code: '72', name: 'TAUSTE CAMPOLIM - SOROCABA / SP' },
    { code: '73', name: 'AMÉLIA LATORRE - JUNDIAÍ / SP' },
    { code: '75', name: 'VL. PROGRESSO - PORTO FELIZ / SP' },
    { code: '76', name: 'TIÊTE / SP' },
    { code: '77', name: 'JD. NOVA IBIÚNA - IBIÚNA / SP' },
    { code: '79', name: 'TAUSTE JUNDIAÍ - JUNDIAÍ / SP' },
    { code: '80', name: 'BOICUCANGA - AVENIDA WALKIR VERGANI' },
    { code: '81', name: 'CIDADE NOVA - ITU / SP' },
    { code: '83', name: 'RIO ACIMA - VOTORANTIM / SP' },
    { code: '84', name: 'JD. R. GARCIA - TATUÍ / SP' },
    { code: '86', name: 'PQ. BELA VISTA - VOTORANTIM / SP' },
    { code: '88', name: 'FARMA PONTE - ALPHAVILLE NOVA ESPLANADA - VOTORANTIM / SP' },
    { code: '91', name: 'JD. ESTÁDIO - ITU / SP' },
    { code: '92', name: 'ROD. JOÃO LEME - SOROCABA / SP' },
    { code: '93', name: 'CONFIANÇA AV. S. PAULO - SOROCABA / SP' },
    { code: '94', name: 'TAUSTE ITAVUVU - SOROCABA / SP' },
    { code: '96', name: 'JOÃO WAGNER WEY - SOROCABA / SP' },
    { code: '97', name: 'ASSAÍ LUZITA - SANTO ANDRÉ / SP' },
    { code: '99', name: 'BANCARIOS - ITAPETININGA / SP' },
    { code: '100', name: 'TAUSTE GAL. CARNEIRO - SOROCABA / SP' },
    { code: '101', name: 'EXTREMA II - MORRO GRANDE' },
    { code: '102', name: 'ROD. ANCHIETA - SÃO PAULO / SP' },
    { code: '104', name: 'TRAVESSÃO - CARAGUATATUBA / SP' },
    { code: '105', name: 'CENTRO - ILHA BELA / SP' },
    { code: '106', name: 'BAMBU - PORTO FELIZ / SP' },
    { code: '107', name: 'PORTO NOVO - CARAGUATATUBA / SP' },
    { code: '108', name: 'PADRE ARLINDO - SÃO PAULO / SP' },
    { code: '109', name: 'SAINT REMY - SOROCABA / SP' },
    { code: '112', name: 'HANS STADEN - UBATUBA / SP' },
    { code: '113', name: 'MARANDUBA - UBATUBA' },
    { code: '114', name: 'VL. AMÉLIA - SÃO SEBASTIÃO / SP' },
    { code: '119', name: 'CURSINO - SÃO PAULO / SP' },
    { code: '120', name: 'POIARES - CARAGUATATUBA / SP' },
    { code: '126', name: 'PEREQUÊ - ILHABELA / SP' },
    { code: '128', name: 'PEREQUEAÇU - UBATUBA/SP' },
    { code: '130', name: 'EXTREMA / MG' },
    { code: '132', name: 'BARRA VELHA - ILHABELA / SP' },
    { code: '133', name: 'JD. PRIMAVERA - CARAGUATATUBA / SP' },
    { code: '137', name: 'CENTRO HISTÓRICO - ILHABELA / SP' },
    { code: '138', name: 'CEL. DOMICIANO - UBATUBA / SP' },
    { code: '146', name: 'CENTRO - SÃO SESBASTIÃO / SP' },
    { code: '147', name: 'GPA - TABOÃO DA SERRA / SP' },
    { code: '148', name: 'BERTIOGA - INDAIÁ' },
    { code: '149', name: 'TAUSTE - S. JOSÉ DOS CAMPOS / SP' },
    { code: '152', name: 'COVABRA - ITATIBA / SP' },
    { code: '153', name: 'WANEL VILLE - SOROCABA / SP' },
    { code: '154', name: 'ITATIBA - JARDIM GALETTO' },
    { code: '155', name: 'CONFIANÇA A. PANNUNZIO - SOROCABA / SP' },
    { code: '158', name: 'J. DE MESQUITA - SOROCABA / SP' },
    { code: '159', name: 'ASSAÍ MOOCA / SP' },
    { code: '161', name: 'BOIÇUCANGA - SÃO SEBASTIÃO / SP' },
    { code: '166', name: 'GPA SÃO JOSÉ - SÃO JOSÉ DOS CAMPOS / SP' },
    { code: '169', name: 'ASSÁI STA. ROSÁLIA - SOROCABA / SP' },
    { code: '170', name: 'GPA JABAQUARA - SÃO PAULO / SP' },    
  ];

  return Promise.all(
    stores.map((store) =>
      prisma.store.upsert({
        where: { code: store.code },
        update: {},
        create: store,
      }),
    ),
  );
}

async function main() {
  console.log('Seed simplificado iniciado...');

  const passwordHash = await bcrypt.hash('123456', 10);

  const users = await upsertUsers(passwordHash);
  console.log(`✔ ${users.length} usuários criados`);

  const stores = await upsertStores();
  console.log(`✔ ${stores.length} lojas criadas`);

  console.log('✅ Seed finalizado com sucesso');

  console.log({
    login: {
      email: 'admin@farmaponte.com.br',
      password: '123456',
    },
  });
}

main()
  .catch((error) => {
    console.error('Erro no seed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });