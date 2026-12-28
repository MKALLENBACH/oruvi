# Regras do MVP 0

| ID | Comportamento observável |
| --- | --- |
| RN-006-001 | Em operação, manter tela ativa e sem som ou opção de pular. Sem passageiro, baixar brilho e usar conteúdo institucional. |
| RN-006-002 | Manter 60% de tempo comercial e 40% editorial quando houver inventário. Intercalar editorial após até dois anúncios, inclusive entre ciclos. Sem limite ou intervalo por anunciante na viagem. |
| RN-006-003 | Verificar vigência, arquivo, cota e cobertura. Ponderar atraso, meta restante e vencimento. Diversidade é preferência. Preencher lacunas com conteúdo próprio sem débito. |
| RN-007-001 | Radar mede presença, sem comprovar atenção ou contar pessoas. Câmera inativa no piloto. Falha do radar suspende ambas as contagens, mantém conteúdo institucional e alerta a equipe. |
| RN-008-001 | No piloto, campanhas acompanham a frota de Canoas fora do município. Atribuir capacidade pelas horas medidas, sem preencher lacunas com a cidade declarada. |
| RN-010-001 | Validar reprodução completa com presença, tela ativa e aplicativo em primeiro plano. Vale parado e em viagem particular. Eventos distintos podem repetir o anunciante. |
| RN-010-002 | Saldo do anunciante = contratado menos validado. Unidades reservadas fazem parte desse saldo. Distribuir apenas unidades livres. Registrar a reserva por equipamento com validade. |
| RN-011-001 | Operar com arquivos válidos por menos de 48 h desde a sincronização. Atingido o limite, exibir conteúdo institucional até sincronizar. A vigência da peça e a cota podem acabar antes. |
| RN-011-002 | Em atividade, enviar eventos, tempo e saúde em lotes a cada 5 min. Atualizar campanhas e parâmetros a cada 15 min. Alertas críticos imediatamente quando possível. Retomar pendências na reconexão. |
| RN-012-001 | Com presença e tela ativa, começar a contar no primeiro movimento. Pausar aos 20 min consecutivos parado e retomar ao mover. Não arredondar tempo para cima. |
| RN-014-001 | Separar aparelho sem expediente de falha. Desligamento previsto após 5 min sem alimentação e sem sessão ativa, sujeito a teste físico. |

## Questões em refinamento

- EP-007 e EP-009 devem medir a estabilidade do radar antes de escolher o tempo de tolerância para leituras intermitentes.
- EP-010 deve definir a destinação de reservas de tablets que nunca retornam. Até essa decisão, sinalizar uso incerto para conciliação e não redistribuí-lo automaticamente.
- EP-012 deve esclarecer como tratar tempo remunerável após 48 horas sem sincronização. A regra de mídia define apenas o fim da publicidade paga.
- EP-004 deve verificar no aparelho a partida automática após desligamento completo. Não presumir suporte do hardware.
