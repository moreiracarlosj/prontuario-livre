// Dados embutidos: CID-10 mais comuns, medicamentos, exames, modelos de consulta, atalhos.
// IMPORTANTE: tudo aqui são SUGESTÕES editáveis. A conferência de doses e condutas é do médico.

export const CID = [
  // Gerais / clínica médica
  ['I10', 'Hipertensão essencial (primária)'], ['E11.9', 'Diabetes mellitus tipo 2 sem complicações'], ['E11.8', 'Diabetes mellitus tipo 2 com complicações não especificadas'],
  ['E10.9', 'Diabetes mellitus tipo 1 sem complicações'], ['E78.5', 'Hiperlipidemia não especificada'], ['E78.0', 'Hipercolesterolemia pura'], ['E66.9', 'Obesidade não especificada'],
  ['E03.9', 'Hipotireoidismo não especificado'], ['E05.9', 'Tireotoxicose (hipertireoidismo) não especificada'], ['D50.9', 'Anemia por deficiência de ferro não especificada'], ['D64.9', 'Anemia não especificada'],
  ['E55.9', 'Deficiência de vitamina D não especificada'], ['E53.8', 'Deficiência de outras vitaminas do complexo B (B12)'],
  ['J00', 'Nasofaringite aguda (resfriado comum)'], ['J02.9', 'Faringite aguda não especificada'], ['J03.9', 'Amigdalite aguda não especificada'], ['J01.9', 'Sinusite aguda não especificada'],
  ['J06.9', 'Infecção aguda das vias aéreas superiores não especificada'], ['J20.9', 'Bronquite aguda não especificada'], ['J18.9', 'Pneumonia não especificada'], ['J30.4', 'Rinite alérgica não especificada'],
  ['J45.9', 'Asma não especificada'], ['J44.9', 'Doença pulmonar obstrutiva crônica não especificada'], ['R05', 'Tosse'], ['R06.0', 'Dispneia'], ['R07.4', 'Dor torácica não especificada'],
  ['H66.9', 'Otite média não especificada'], ['H10.9', 'Conjuntivite não especificada'], ['B34.9', 'Infecção viral não especificada'], ['A09', 'Diarreia e gastroenterite de origem infecciosa presumível'],
  ['K29.7', 'Gastrite não especificada'], ['K21.0', 'Doença do refluxo gastroesofágico com esofagite'], ['K21.9', 'Doença do refluxo gastroesofágico sem esofagite'], ['K30', 'Dispepsia'],
  ['K59.0', 'Constipação'], ['K58.9', 'Síndrome do cólon irritável sem diarreia'], ['R10.4', 'Outras dores abdominais e as não especificadas'], ['R11', 'Náusea e vômitos'],
  ['N39.0', 'Infecção do trato urinário de localização não especificada'], ['N30.0', 'Cistite aguda'], ['N20.0', 'Calculose do rim'], ['N18.9', 'Doença renal crônica não especificada'],
  ['M54.5', 'Dor lombar baixa'], ['M54.2', 'Cervicalgia'], ['M54.4', 'Lumbago com ciática'], ['M79.1', 'Mialgia'], ['M25.5', 'Dor articular'], ['M19.9', 'Artrose não especificada'], ['M75.1', 'Síndrome do manguito rotador'], ['M77.9', 'Entesopatia não especificada'],
  ['R51', 'Cefaleia'], ['G43.9', 'Enxaqueca não especificada'], ['G44.2', 'Cefaleia tensional'], ['R42', 'Tontura e instabilidade'], ['R50.9', 'Febre não especificada'], ['R53', 'Mal-estar e fadiga'],
  ['F41.1', 'Ansiedade generalizada'], ['F41.2', 'Transtorno misto ansioso e depressivo'], ['F32.9', 'Episódio depressivo não especificado'], ['F51.0', 'Insônia não orgânica'],
  ['L30.9', 'Dermatite não especificada'], ['L20.9', 'Dermatite atópica não especificada'], ['L50.9', 'Urticária não especificada'], ['B35.3', 'Tinha dos pés'], ['B86', 'Escabiose'], ['B85.0', 'Pediculose do couro cabeludo'], ['L70.0', 'Acne vulgar'],
  ['I25.9', 'Doença isquêmica crônica do coração não especificada'], ['I50.9', 'Insuficiência cardíaca não especificada'], ['I48', 'Fibrilação e flutter atrial'], ['I83.9', 'Varizes dos membros inferiores sem úlcera ou inflamação'],
  ['Z00.0', 'Exame médico geral'], ['Z76.0', 'Emissão de prescrição de repetição'], ['Z02.7', 'Emissão de atestado médico'], ['Z23', 'Necessidade de imunização contra doença bacteriana única'], ['Z71.3', 'Aconselhamento e supervisão dietética'],
  // Ginecologia
  ['Z01.4', 'Exame ginecológico (geral) (de rotina)'], ['Z12.4', 'Exame especial de rastreamento de neoplasia do colo do útero'], ['Z12.3', 'Exame especial de rastreamento de neoplasia da mama'],
  ['Z30.0', 'Aconselhamento geral sobre anticoncepção'], ['Z30.1', 'Inserção de dispositivo anticoncepcional (DIU)'], ['Z30.4', 'Vigilância de drogas anticoncepcionais'], ['Z30.2', 'Esterilização'],
  ['N76.0', 'Vaginite aguda'], ['N76.1', 'Vaginite subaguda e crônica'], ['N77.1', 'Vaginite, vulvite e vulvovaginite em doenças infecciosas e parasitárias'], ['B37.3', 'Candidíase da vulva e da vagina'], ['A59.0', 'Tricomoníase urogenital'],
  ['N89.8', 'Outras afecções não inflamatórias especificadas da vagina (vaginose bacteriana)'], ['N72', 'Doença inflamatória do colo do útero (cervicite)'], ['N73.9', 'Doença inflamatória pélvica feminina não especificada'], ['A56.0', 'Infecção do trato geniturinário inferior por clamídia'],
  ['N92.0', 'Menstruação excessiva e frequente com ciclo regular'], ['N92.1', 'Menstruação excessiva e frequente com ciclo irregular'], ['N93.9', 'Hemorragia uterina ou vaginal anormal não especificada'], ['N91.2', 'Amenorreia não especificada'],
  ['N94.6', 'Dismenorreia não especificada'], ['N94.3', 'Síndrome de tensão pré-menstrual'], ['N80.9', 'Endometriose não especificada'], ['N83.2', 'Cistos ovarianos (outros e não especificados)'], ['D25.9', 'Leiomioma do útero não especificado'],
  ['E28.2', 'Síndrome do ovário policístico'], ['N95.1', 'Estados da menopausa e do climatério feminino'], ['N95.2', 'Vaginite atrófica pós-menopáusica'], ['N97.9', 'Infertilidade feminina não especificada'],
  ['N63', 'Nódulo mamário não especificado'], ['N64.4', 'Mastodínia'], ['N60.9', 'Displasia mamária benigna não especificada'], ['N87.9', 'Displasia do colo do útero não especificada'], ['R87.6', 'Achados anormais em esfregaços de colo uterino (citologia)'],
  ['N81.9', 'Prolapso genital feminino não especificado'], ['N39.3', 'Incontinência urinária de esforço'], ['N32.8', 'Outros transtornos especificados da bexiga (bexiga hiperativa)'], ['N30.9', 'Cistite não especificada'],
  // Obstetrícia / puerpério
  ['Z34.0', 'Supervisão de gravidez normal — primeira gestação'], ['Z34.8', 'Supervisão de outras gravidezes normais'], ['Z34.9', 'Supervisão de gravidez normal não especificada'], ['Z35.9', 'Supervisão de gravidez de alto risco não especificada'],
  ['Z32.1', 'Gravidez confirmada'], ['O21.0', 'Hiperêmese gravídica leve'], ['O21.1', 'Hiperêmese gravídica com distúrbio metabólico'], ['O20.0', 'Ameaça de aborto'], ['O02.1', 'Aborto retido'], ['O03.9', 'Aborto espontâneo completo ou não especificado sem complicação'],
  ['O13', 'Hipertensão gestacional [induzida pela gravidez] sem proteinúria significativa'], ['O14.0', 'Pré-eclâmpsia moderada'], ['O14.1', 'Pré-eclâmpsia grave'], ['O10.0', 'Hipertensão essencial pré-existente complicando a gravidez'],
  ['O24.4', 'Diabetes mellitus que surge durante a gravidez (gestacional)'], ['O24.1', 'Diabetes mellitus pré-existente tipo 2 na gravidez'], ['O23.4', 'Infecção não especificada do trato urinário na gravidez'], ['O23.1', 'Infecção da bexiga na gravidez'], ['O23.5', 'Infecção do trato genital na gravidez'],
  ['O99.0', 'Anemia complicando a gravidez, parto e puerpério'], ['O60.0', 'Trabalho de parto prematuro sem parto'], ['O36.5', 'Cuidados maternos por deficiência de crescimento fetal'], ['O36.0', 'Cuidados maternos por isoimunização Rh'], ['O46.9', 'Hemorragia anteparto não especificada'],
  ['O47.0', 'Falso trabalho de parto antes de 37 semanas completas'], ['O26.8', 'Outras afecções especificadas relacionadas com a gravidez'], ['O32.1', 'Cuidados maternos por apresentação pélvica'], ['O48', 'Gravidez prolongada'], ['O30.0', 'Gestação dupla'], ['O09.9', 'Supervisão de gravidez de alto risco não especificada'],
  ['Z39.1', 'Assistência e exame da mãe que amamenta'], ['Z39.2', 'Seguimento pós-parto de rotina'], ['O92.2', 'Outras afecções da mama associadas ao parto e à lactação'], ['O86.4', 'Febre de origem desconhecida consecutiva ao parto'],
];

export const MEDS = [
  // Analgésicos / antitérmicos / AINEs
  ['Dipirona 500 mg comprimido', 'Tomar 1 comprimido por via oral a cada 6 horas, se dor ou febre.', '1 caixa'],
  ['Dipirona 500 mg/mL solução oral (gotas)', 'Tomar 20 a 40 gotas por via oral a cada 6 horas, se dor ou febre.', '1 frasco'],
  ['Paracetamol 750 mg comprimido', 'Tomar 1 comprimido por via oral a cada 8 horas, se dor ou febre.', '1 caixa'],
  ['Ibuprofeno 600 mg comprimido', 'Tomar 1 comprimido por via oral a cada 8 horas, após as refeições, por 3 dias.', '1 caixa'],
  ['Naproxeno 500 mg comprimido', 'Tomar 1 comprimido por via oral a cada 12 horas, após as refeições, por 5 dias.', '1 caixa'],
  ['Diclofenaco potássico 50 mg comprimido', 'Tomar 1 comprimido por via oral a cada 8 horas, após as refeições, por 3 dias.', '1 caixa'],
  ['Ciclobenzaprina 5 mg comprimido', 'Tomar 1 comprimido por via oral a cada 8 horas por 5 dias.', '1 caixa'],
  // Antimicrobianos
  ['Amoxicilina 500 mg cápsula', 'Tomar 1 cápsula por via oral a cada 8 horas por 7 dias.', '21 cápsulas'],
  ['Amoxicilina 875 mg + clavulanato 125 mg comprimido', 'Tomar 1 comprimido por via oral a cada 12 horas por 7 dias.', '14 comprimidos'],
  ['Azitromicina 500 mg comprimido', 'Tomar 1 comprimido por via oral 1 vez ao dia por 3 dias.', '3 comprimidos'],
  ['Cefalexina 500 mg cápsula', 'Tomar 1 cápsula por via oral a cada 6 horas por 7 dias.', '28 cápsulas'],
  ['Nitrofurantoína 100 mg cápsula', 'Tomar 1 cápsula por via oral a cada 6 horas por 5 dias.', '20 cápsulas'],
  ['Metronidazol 250 mg comprimido', 'Tomar 2 comprimidos por via oral a cada 12 horas por 7 dias.', '28 comprimidos'],
  ['Secnidazol 1 g comprimido', 'Tomar 1 comprimido por via oral em dose única.', '1 comprimido'],
  ['Fluconazol 150 mg cápsula', 'Tomar 1 cápsula por via oral em dose única.', '1 cápsula'],
  ['Clotrimazol 10 mg/g creme vaginal', 'Aplicar 1 aplicador por via vaginal ao deitar por 7 noites.', '1 bisnaga'],
  ['Albendazol 400 mg comprimido', 'Tomar 1 comprimido por via oral em dose única.', '1 comprimido'],
  // Cardiometabólico
  ['Losartana potássica 50 mg comprimido', 'Tomar 1 comprimido por via oral pela manhã. Uso contínuo.', '30 comprimidos'],
  ['Enalapril 10 mg comprimido', 'Tomar 1 comprimido por via oral a cada 12 horas. Uso contínuo.', '60 comprimidos'],
  ['Anlodipino 5 mg comprimido', 'Tomar 1 comprimido por via oral 1 vez ao dia. Uso contínuo.', '30 comprimidos'],
  ['Hidroclorotiazida 25 mg comprimido', 'Tomar 1 comprimido por via oral pela manhã. Uso contínuo.', '30 comprimidos'],
  ['Metformina 850 mg comprimido', 'Tomar 1 comprimido por via oral 2 vezes ao dia, junto ao almoço e ao jantar. Uso contínuo.', '60 comprimidos'],
  ['Sinvastatina 20 mg comprimido', 'Tomar 1 comprimido por via oral à noite. Uso contínuo.', '30 comprimidos'],
  ['Atorvastatina 20 mg comprimido', 'Tomar 1 comprimido por via oral à noite. Uso contínuo.', '30 comprimidos'],
  ['Ácido acetilsalicílico (AAS) 100 mg comprimido', 'Tomar 1 comprimido por via oral após o almoço. Uso contínuo.', '30 comprimidos'],
  // Gastro
  ['Omeprazol 20 mg cápsula', 'Tomar 1 cápsula por via oral em jejum, 30 minutos antes do café da manhã, por 30 dias.', '30 cápsulas'],
  ['Metoclopramida 10 mg comprimido', 'Tomar 1 comprimido por via oral a cada 8 horas, se náuseas ou vômitos.', '1 caixa'],
  ['Ondansetrona 8 mg comprimido', 'Tomar 1 comprimido por via oral a cada 8 horas, se náuseas ou vômitos.', '1 caixa'],
  ['Butilescopolamina 10 mg comprimido', 'Tomar 1 comprimido por via oral a cada 8 horas, se cólica.', '1 caixa'],
  ['Simeticona 40 mg comprimido', 'Tomar 1 comprimido por via oral após as refeições, se gases ou desconforto.', '1 caixa'],
  ['Sais de reidratação oral (envelope)', 'Dissolver 1 envelope em 1 litro de água filtrada e tomar aos poucos após cada evacuação líquida.', '10 envelopes'],
  // Respiratório / alergia
  ['Loratadina 10 mg comprimido', 'Tomar 1 comprimido por via oral 1 vez ao dia por 7 dias.', '7 comprimidos'],
  ['Desloratadina 5 mg comprimido', 'Tomar 1 comprimido por via oral 1 vez ao dia por 7 dias.', '7 comprimidos'],
  ['Salbutamol 100 mcg/jato aerossol', 'Inalar 2 jatos a cada 6 horas, se falta de ar ou chiado.', '1 frasco'],
  ['Cloreto de sódio 0,9% solução nasal', 'Aplicar 2 a 3 jatos em cada narina, 4 a 6 vezes ao dia.', '1 frasco'],
  // Pré-natal e ginecologia
  ['Ácido fólico 5 mg comprimido', 'Tomar 1 comprimido por via oral 1 vez ao dia.', '30 comprimidos'],
  ['Sulfato ferroso 40 mg de ferro elementar (comprimido)', 'Tomar 1 comprimido por via oral 1 vez ao dia, 1 hora antes do almoço, com suco cítrico.', '30 comprimidos'],
  ['Carbonato de cálcio 500 mg (elementar) comprimido', 'Tomar 1 comprimido por via oral 2 vezes ao dia, após almoço e jantar (afastar do ferro).', '60 comprimidos'],
  ['AAS 100 mg (profilaxia de pré-eclâmpsia)', 'Tomar 1 comprimido por via oral à noite, conforme indicação obstétrica.', '30 comprimidos'],
  ['Metildopa 250 mg comprimido', 'Tomar 1 comprimido por via oral a cada 8 horas.', '90 comprimidos'],
  ['Nifedipino retard 20 mg comprimido', 'Tomar 1 comprimido por via oral a cada 12 horas.', '60 comprimidos'],
  ['Levonorgestrel 0,15 mg + etinilestradiol 0,03 mg', 'Tomar 1 comprimido por via oral 1 vez ao dia, sempre no mesmo horário, por 21 dias; pausa de 7 dias.', '3 cartelas'],
  ['Desogestrel 75 mcg comprimido', 'Tomar 1 comprimido por via oral 1 vez ao dia, sem pausa, sempre no mesmo horário.', '3 cartelas'],
  ['Acetato de medroxiprogesterona 150 mg/mL injetável', 'Aplicar 1 ampola por via intramuscular a cada 3 meses.', '1 ampola'],
];

export const EXAMS = {
  'Laboratório': ['Hemograma completo', 'Glicemia de jejum', 'Hemoglobina glicada (HbA1c)', 'Colesterol total e frações', 'Triglicerídeos', 'Creatinina', 'Ureia', 'TGO (AST)', 'TGP (ALT)', 'Gama GT', 'TSH', 'T4 livre', 'Ácido úrico', 'Sódio e potássio', 'Cálcio sérico', 'Ferritina', 'Ferro sérico', 'Vitamina D (25-OH)', 'Vitamina B12', 'PCR (proteína C reativa)', 'VHS', 'Urina tipo I (EAS)', 'Urocultura com antibiograma', 'Parasitológico de fezes', 'Pesquisa de sangue oculto nas fezes', 'Beta-hCG quantitativo', 'Prolactina', 'FSH', 'LH', 'Estradiol', 'Testosterona total', 'PSA total', 'Microalbuminúria (amostra isolada)', 'Relação proteína/creatinina urinária'],
  'Pré-natal / GO': ['Tipagem sanguínea ABO e fator Rh', 'Coombs indireto', 'VDRL', 'Anti-HIV 1 e 2', 'HBsAg', 'Anti-HBs', 'Anti-HCV', 'Toxoplasmose IgG e IgM', 'Rubéola IgG e IgM', 'Citomegalovírus IgG e IgM', 'TOTG 75 g (curva glicêmica, jejum e 2 h)', 'Swab vaginal e retal para Streptococcus agalactiae (EGB)', 'Cultura de secreção vaginal', 'Citopatológico de colo do útero (Papanicolau)', 'Pesquisa de Chlamydia / gonococo (PCR)', 'Bacterioscopia de secreção vaginal'],
  'Imagem e outros': ['Radiografia de tórax PA e perfil', 'Radiografia de coluna lombar', 'Ultrassonografia de abdome total', 'Ultrassonografia de vias urinárias', 'Ultrassonografia de tireoide', 'Ultrassonografia pélvica transvaginal', 'Ultrassonografia obstétrica', 'Ultrassonografia obstétrica 1º trimestre (11–14 semanas, translucência nucal)', 'Ultrassonografia morfológica 2º trimestre (20–24 semanas)', 'Ultrassonografia obstétrica com Doppler e perfil biofísico', 'Ultrassonografia de mamas', 'Mamografia bilateral', 'Densitometria óssea', 'Eletrocardiograma de repouso', 'Ecocardiograma transtorácico', 'Teste ergométrico'],
};
export const ALL_EXAMS = Object.values(EXAMS).flat();

export const EXAM_PACKS = [
  { nome: 'Check-up adulto', itens: ['Hemograma completo', 'Glicemia de jejum', 'Colesterol total e frações', 'Triglicerídeos', 'Creatinina', 'TGO (AST)', 'TGP (ALT)', 'TSH', 'Urina tipo I (EAS)'] },
  { nome: 'Acompanhamento de diabetes', itens: ['Glicemia de jejum', 'Hemoglobina glicada (HbA1c)', 'Colesterol total e frações', 'Triglicerídeos', 'Creatinina', 'Microalbuminúria (amostra isolada)', 'Urina tipo I (EAS)'] },
  { nome: 'Acompanhamento de hipertensão', itens: ['Creatinina', 'Sódio e potássio', 'Glicemia de jejum', 'Colesterol total e frações', 'Triglicerídeos', 'Ácido úrico', 'Urina tipo I (EAS)', 'Eletrocardiograma de repouso'] },
  { nome: 'Pré-natal — 1º trimestre', itens: ['Hemograma completo', 'Tipagem sanguínea ABO e fator Rh', 'Glicemia de jejum', 'VDRL', 'Anti-HIV 1 e 2', 'HBsAg', 'Anti-HCV', 'Toxoplasmose IgG e IgM', 'Rubéola IgG e IgM', 'Urina tipo I (EAS)', 'Urocultura com antibiograma', 'TSH', 'Ultrassonografia obstétrica 1º trimestre (11–14 semanas, translucência nucal)'] },
  { nome: 'Pré-natal — 2º trimestre', itens: ['TOTG 75 g (curva glicêmica, jejum e 2 h)', 'Urina tipo I (EAS)', 'Urocultura com antibiograma', 'Ultrassonografia morfológica 2º trimestre (20–24 semanas)', 'Hemograma completo'] },
  { nome: 'Pré-natal — 3º trimestre', itens: ['Hemograma completo', 'Glicemia de jejum', 'VDRL', 'Anti-HIV 1 e 2', 'HBsAg', 'Toxoplasmose IgG e IgM', 'Urina tipo I (EAS)', 'Urocultura com antibiograma', 'Swab vaginal e retal para Streptococcus agalactiae (EGB)', 'Ultrassonografia obstétrica com Doppler e perfil biofísico'] },
  { nome: 'Rastreamento ginecológico', itens: ['Citopatológico de colo do útero (Papanicolau)', 'Mamografia bilateral', 'Ultrassonografia pélvica transvaginal'] },
  { nome: 'Climatério', itens: ['FSH', 'Estradiol', 'TSH', 'Glicemia de jejum', 'Colesterol total e frações', 'Triglicerídeos', 'Mamografia bilateral', 'Densitometria óssea', 'Vitamina D (25-OH)'] },
];

// Exames e vacinas do pré-natal (referência: Ministério da Saúde — conferir protocolo local vigente)
export const PN_EXAMES = [
  { k: 'hemograma1', t: 1, n: 'Hemograma' }, { k: 'abo', t: 1, n: 'Tipagem ABO/Rh (Coombs indireto se Rh−)' }, { k: 'glicemia1', t: 1, n: 'Glicemia de jejum' },
  { k: 'vdrl1', t: 1, n: 'Sífilis (VDRL / teste rápido)' }, { k: 'hiv1', t: 1, n: 'Anti-HIV' }, { k: 'hbsag1', t: 1, n: 'HBsAg' }, { k: 'hcv', t: 1, n: 'Anti-HCV' },
  { k: 'toxo1', t: 1, n: 'Toxoplasmose IgG/IgM' }, { k: 'rubeola', t: 1, n: 'Rubéola IgG/IgM' }, { k: 'eas1', t: 1, n: 'Urina tipo I (EAS)' }, { k: 'urocultura1', t: 1, n: 'Urocultura' },
  { k: 'tsh', t: 1, n: 'TSH' }, { k: 'usg1', t: 1, n: 'USG 1º tri (datação / translucência nucal)' }, { k: 'cito', t: 1, n: 'Citopatológico (se em atraso)' },
  { k: 'totg', t: 2, n: 'TOTG 75 g (24–28 sem)' }, { k: 'usg2', t: 2, n: 'USG morfológica (20–24 sem)' }, { k: 'toxo2', t: 2, n: 'Toxoplasmose (se suscetível)' }, { k: 'coombs2', t: 2, n: 'Coombs indireto (se Rh−)' }, { k: 'eas2', t: 2, n: 'Urina tipo I / urocultura' },
  { k: 'hemograma3', t: 3, n: 'Hemograma' }, { k: 'glicemia3', t: 3, n: 'Glicemia de jejum' }, { k: 'vdrl3', t: 3, n: 'Sífilis (repetir)' }, { k: 'hiv3', t: 3, n: 'Anti-HIV (repetir)' }, { k: 'hbsag3', t: 3, n: 'HBsAg (se suscetível)' },
  { k: 'eas3', t: 3, n: 'Urina tipo I / urocultura' }, { k: 'egb', t: 3, n: 'Swab vaginal/retal EGB (35–37 sem)' }, { k: 'usg3', t: 3, n: 'USG 3º tri (crescimento / apresentação)' },
];
export const PN_VACINAS = [
  { k: 'dtpa', n: 'dTpa (a partir de 20 sem, a cada gestação)' }, { k: 'hepb', n: 'Hepatite B (3 doses se não imunizada)' }, { k: 'influenza', n: 'Influenza (sazonal)' },
  { k: 'covid', n: 'COVID-19 (conforme calendário vigente)' }, { k: 'vsr', n: 'VSR (28–36 sem, conforme disponibilidade/PNI)' }, { k: 'antiD', n: 'Imunoglobulina anti-D (se Rh− e indicação)' },
];
export const PN_RISCO = ['Idade < 15 ou > 35 anos', 'Hipertensão crônica', 'Diabetes mellitus prévio', 'Obesidade (IMC ≥ 30)', 'Cardiopatia', 'Nefropatia', 'Doença autoimune / tromboembólica', 'Epilepsia / doença psiquiátrica grave', 'HIV / sífilis / hepatite / outras infecções', 'Pré-eclâmpsia ou eclâmpsia em gestação anterior', 'Parto prematuro prévio', 'Perda fetal / ≥ 3 abortamentos', 'Cesárea anterior (≥ 2) ou cirurgia uterina', 'Gestação múltipla', 'Isoimunização Rh', 'Uso de álcool, tabaco ou outras drogas', 'Malformação fetal / CIUR / polidrâmnio / oligoâmnio', 'Sangramento / placenta prévia'];

const EF_NORMAL = 'BEG, corado(a), hidratado(a), anictérico(a), acianótico(a), afebril. AC: RCR em 2T, BNF, sem sopros. AP: MV+ bilateral, sem ruídos adventícios. Abdome: plano, flácido, indolor à palpação, RHA+, sem massas ou visceromegalias. MMII: sem edema, panturrilhas livres. Neuro: orientado(a), sem déficits focais.';

export const DEFAULT_MACROS = [
  { k: 'efn', v: EF_NORMAL },
  { k: 'nega', v: 'Nega febre, dispneia, dor torácica, vômitos, alterações urinárias e intestinais.' },
  { k: 'retorno', v: 'Retorno em __ dias ou antes, se piora do quadro.' },
  { k: 'alarme', v: 'Orientado(a) a procurar pronto atendimento se febre persistente, dispneia, dor intensa ou piora do quadro.' },
  { k: 'pnef', v: 'BEG, corada, hidratada. AC e AP sem alterações. Abdome gravídico, útero compatível com a IG, indolor. Sem edema de MMII relevante.' },
  { k: 'pnorient', v: 'Orientada sobre sinais de alarme na gestação: sangramento vaginal, perda de líquido, redução de movimentos fetais, cefaleia intensa, alteração visual, dor epigástrica, contrações regulares e febre — procurar a maternidade.' },
  { k: 'ginef', v: 'Mamas simétricas, sem nódulos palpáveis, sem descarga papilar. Especular: colo epitelizado, sem lesões, sem leucorreia patológica. Toque: útero em AVF, mobilidade preservada, anexos sem massas, sem dor à mobilização.' },
];

export const CONSULT_TEMPLATES = [
  { id: 'retorno', nome: 'Retorno / reavaliação', tipo: 'geral', queixa: 'Retorno para reavaliação.', hda: 'Paciente retorna para reavaliação. Refere melhora/piora de ___ . Adesão ao tratamento: ___ . Resultado de exames: ___ .', exameFisico: EF_NORMAL, conduta: 'Manter conduta. ;retorno' },
  { id: 'primeira', nome: 'Primeira consulta (clínica geral)', tipo: 'geral', queixa: '', hda: '', antecedentes: 'Antecedentes pessoais: ___ \nAntecedentes familiares: ___ \nCirurgias prévias: ___ \nAlergias: ___ \nMedicações em uso: ___ \nHábitos (tabagismo, etilismo, atividade física, alimentação): ___ ', exameFisico: EF_NORMAL, conduta: '' },
  { id: 'has', nome: 'Hipertensão arterial (seguimento)', tipo: 'geral', queixa: 'Acompanhamento de hipertensão arterial.', hda: 'Paciente em seguimento de HAS, em uso de ___ . Nega cefaleia, dor torácica, dispneia, palpitações e edema. Adesão medicamentosa: ___ . Dieta/atividade física: ___ .', exameFisico: EF_NORMAL, hipoteses: [{ cid: 'I10', desc: 'Hipertensão essencial (primária)' }], conduta: 'Orientações: dieta com restrição de sódio, atividade física regular, adesão medicamentosa. Manter/ajustar anti-hipertensivo: ___ . Exames de controle: ___ . ;retorno' },
  { id: 'dm2', nome: 'Diabetes tipo 2 (seguimento)', tipo: 'geral', queixa: 'Acompanhamento de diabetes mellitus tipo 2.', hda: 'Paciente em seguimento de DM2, em uso de ___ . Nega poliúria, polidipsia, perda de peso, hipoglicemias. Glicemias domiciliares: ___ . Última HbA1c: ___ .', exameFisico: EF_NORMAL + ' Pés: sem lesões, pulsos presentes, sensibilidade preservada.', hipoteses: [{ cid: 'E11.9', desc: 'Diabetes mellitus tipo 2 sem complicações' }], conduta: 'Orientações dietéticas e atividade física. Revisão de pés. Solicitar HbA1c, perfil lipídico, creatinina e relação albumina/creatinina. ;retorno' },
  { id: 'ivas', nome: 'IVAS / resfriado', tipo: 'geral', queixa: 'Coriza, dor de garganta e tosse.', hda: 'Quadro iniciado há ___ dias com coriza, dor de garganta e tosse. ;nega', exameFisico: 'BEG, afebril. Orofaringe: hiperemia leve, sem exsudato. Otoscopia sem alterações. AP: MV+ sem ruídos adventícios.', hipoteses: [{ cid: 'J06.9', desc: 'Infecção aguda das vias aéreas superiores não especificada' }], conduta: 'Sintomáticos, hidratação e repouso. ;alarme' },
  { id: 'lombalgia', nome: 'Lombalgia', tipo: 'geral', queixa: 'Dor lombar.', hda: 'Dor lombar há ___ dias, tipo ___ , intensidade ___ /10, sem irradiação / com irradiação para ___ . Nega trauma, febre, perda de peso, alterações esfincterianas ou déficit motor.', exameFisico: 'Coluna: dor à palpação paravertebral lombar, sem deformidades. Lasègue negativo. Força e sensibilidade preservadas em MMII.', hipoteses: [{ cid: 'M54.5', desc: 'Dor lombar baixa' }], conduta: 'Analgesia, calor local, manter atividade conforme tolerância. ;alarme' },
  { id: 'itu', nome: 'Infecção urinária (cistite)', tipo: 'geral', queixa: 'Disúria e polaciúria.', hda: 'Disúria e polaciúria há ___ dias. Nega febre, dor lombar, corrimento ou sangramento vaginal.', exameFisico: 'BEG, afebril. Abdome: dor leve suprapúbica. Giordano negativo.', hipoteses: [{ cid: 'N30.0', desc: 'Cistite aguda' }], conduta: 'Solicitar EAS e urocultura. Hidratação. Antibioticoterapia conforme prescrição. ;alarme' },
  { id: 'gastro', nome: 'Gastroenterite / diarreia aguda', tipo: 'geral', queixa: 'Diarreia e vômitos.', hda: 'Quadro de diarreia há ___ dias, ___ evacuações/dia, com/sem muco ou sangue. Vômitos: ___ . Febre: ___ . Ingesta oral: ___ .', exameFisico: 'Hidratação: ___ . Abdome: RHA aumentados, doloroso difusamente, sem sinais de peritonite.', hipoteses: [{ cid: 'A09', desc: 'Diarreia e gastroenterite de origem infecciosa presumível' }], conduta: 'Hidratação oral / SRO, dieta leve, sintomáticos. ;alarme' },
  { id: 'cefaleia', nome: 'Cefaleia', tipo: 'geral', queixa: 'Cefaleia.', hda: 'Cefaleia há ___ , localização ___ , caráter ___ , intensidade ___ /10, fatores de piora/melhora ___ . Nega sinais de alarme (febre, rigidez de nuca, déficit focal, vômitos em jato, piora progressiva).', exameFisico: 'BEG. Sem sinais meníngeos. Pares cranianos sem alterações. Força e sensibilidade preservadas.', hipoteses: [{ cid: 'R51', desc: 'Cefaleia' }], conduta: 'Analgesia, orientações de higiene do sono e gatilhos. ;alarme' },
  { id: 'gineco', nome: 'Consulta ginecológica de rotina', tipo: 'gineco', queixa: 'Consulta ginecológica de rotina.', hda: 'DUM: ___ . Ciclos: ___ . Método contraceptivo: ___ . G_P_A_ . Última citologia: ___ . Último exame de mamas/mamografia: ___ . Queixas: ___ ', exameFisico: '', hipoteses: [{ cid: 'Z01.4', desc: 'Exame ginecológico (geral) (de rotina)' }], conduta: 'Coleta de citopatológico se indicada. Solicitar exames de rotina conforme faixa etária. ;retorno' },
  { id: 'contra', nome: 'Planejamento familiar / contracepção', tipo: 'gineco', queixa: 'Aconselhamento contraceptivo.', hda: 'Deseja método contraceptivo. Método atual: ___ . Critérios de elegibilidade avaliados (tabagismo, enxaqueca com aura, TEV prévio, HAS, amamentação): ___ .', hipoteses: [{ cid: 'Z30.0', desc: 'Aconselhamento geral sobre anticoncepção' }], conduta: 'Discutidas opções, eficácia, efeitos adversos e uso correto. Método escolhido: ___ . Orientada sobre uso de preservativo para prevenção de ISTs.' },
  { id: 'corrimento', nome: 'Corrimento vaginal', tipo: 'gineco', queixa: 'Corrimento vaginal.', hda: 'Corrimento há ___ dias, aspecto ___ , odor ___ , prurido ___ . Nega dor pélvica, febre, sangramento. Parceiro(s): ___ .', exameFisico: 'Especular: conteúdo vaginal ___ , colo ___ . pH: ___ . Teste das aminas: ___ .', hipoteses: [{ cid: 'N76.0', desc: 'Vaginite aguda' }], conduta: 'Tratamento conforme etiologia. Orientações. Tratar/avaliar parceria quando indicado. Considerar rastreio de ISTs.' },
  { id: 'climaterio', nome: 'Climatério / menopausa', tipo: 'gineco', queixa: 'Sintomas do climatério.', hda: 'Última menstruação: ___ . Fogachos: ___ . Alterações do sono/humor: ___ . Ressecamento vaginal: ___ . Sangramento pós-menopausa: ___ .', hipoteses: [{ cid: 'N95.1', desc: 'Estados da menopausa e do climatério feminino' }], conduta: 'Orientações sobre estilo de vida. Avaliar indicação de terapia hormonal. Rastreamentos conforme idade (mamografia, citologia, densitometria).' },
];

export const DOC_TYPES = {
  receita: { label: 'Receita simples', ic: 'pill' },
  receita_especial: { label: 'Receita de controle especial (2 vias)', ic: 'lock' },
  exames: { label: 'Pedido de exames', ic: 'flask' },
  atestado: { label: 'Atestado médico', ic: 'file' },
  declaracao: { label: 'Declaração de comparecimento', ic: 'clock' },
  encaminhamento: { label: 'Encaminhamento', ic: 'chevron' },
  relatorio: { label: 'Relatório médico', ic: 'file' },
  livre: { label: 'Documento em branco', ic: 'edit' },
};

export const LAYOUT_PRESETS = {
  simples: { name: 'Simples (consultório)', headerMode: 'texto', logoPos: 'left', h1: '{{servico}}', h2: '{{medico}} — {{especialidade}}', h3: '{{endereco}} · {{telefone}}', footer: '', accent: '#0b7a75', font: 'sans' },
  prefeitura: { name: 'Prefeitura / UBS (modelo)', headerMode: 'texto', logoPos: 'center', h1: 'PREFEITURA MUNICIPAL DE ____________', h2: 'SECRETARIA MUNICIPAL DE SAÚDE', h3: '{{servico}}', footer: '{{endereco}} · {{telefone}}', accent: '#1f3a5f', font: 'serif' },
  hospital: { name: 'Hospital (modelo)', headerMode: 'texto', logoPos: 'left', h1: '{{servico}}', h2: 'Serviço de Ginecologia e Obstetrícia / Clínica Médica', h3: '{{endereco}} · {{telefone}}', footer: 'Documento gerado eletronicamente — válido somente com assinatura e carimbo do médico.', accent: '#7a1f2b', font: 'sans' },
  timbrado: { name: 'Papel timbrado próprio (imagem de fundo)', headerMode: 'nenhum', logoPos: 'left', h1: '', h2: '', h3: '', footer: '', accent: '#000000', font: 'sans', margins: { t: 45, r: 20, b: 30, l: 20 } },
};

export function newLayout(preset = 'simples', extra = {}) {
  const p = LAYOUT_PRESETS[preset] || LAYOUT_PRESETS.simples;
  return { id: 'l' + Math.random().toString(36).slice(2, 8), pageSize: 'A4', margins: { t: 15, r: 18, b: 18, l: 18 }, fontSize: 11, logo: null, logoH: 20, bgImage: null, headerImage: null, footerImage: null, showSignature: true, ...JSON.parse(JSON.stringify(p)), ...extra };
}

export function defaultConfig() {
  const l1 = newLayout('simples', { id: 'l_simples' });
  return {
    version: 1, updatedAt: '', profile: { nome: '', crm: '', uf: '', especialidade: '', rqe: '', servico: '', endereco: '', telefone: '', cidade: '' },
    layouts: [l1, newLayout('prefeitura', { id: 'l_pref' }), newLayout('hospital', { id: 'l_hosp' }), newLayout('timbrado', { id: 'l_timbrado' })],
    defaultLayoutId: 'l_simples', macros: DEFAULT_MACROS.map(m => ({ ...m })), favMeds: [], customPacks: [], settings: { signatureCity: true, fichaUpper: true, fichaTitulo: '' },
  };
}
