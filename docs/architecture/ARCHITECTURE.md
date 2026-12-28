# Arquitetura aprovada · etapa 2.1

Um monorepo com clientes independentes e um backend modular. A implementação ocorre por histórias. As tecnologias abaixo são decisões de projeto.

| Área | Contrato de responsabilidade |
| --- | --- |
| apps/web | Site e formulários públicos |
| apps/admin | Operação, programação, diagnóstico e validação |
| apps/ads e apps/drive | Portais instaláveis para empresas e motoristas |
| apps/screen-android | Reprodução nativa, radar, localização municipal, fila local |
| packages | Componentes, contratos, tipos, validações, configuração e utilitários |
| supabase | PostgreSQL, Auth, Storage, Cron, Realtime e Edge Functions TypeScript |

## Ferramentas

Web em Next.js, TypeScript e Tailwind com shadcn/ui, Lucide, TanStack Query, React Hook Form, Zod, Recharts e Motion. Workspace com pnpm e Turborepo. Android em Gradle, Kotlin, Compose e MVVM por funcionalidade, com Media3, Room, WorkManager, Hilt, Flow, DataStore e Keystore. Avaliar Bluetooth LE com radar HLK-LD2410C no Galaxy Tab A9+ 5G. Ponte ESP32 apenas se necessária. Confirmar em bancada a alimentação e o modo quiosque.

## Caminho de uma inserção

1. O administrador vincula o dispositivo com código temporário. O Core entrega credencial revogável, programação e cotas por campanha.
2. O Screen armazena arquivos, valida vigência e presença, seleciona uma peça e registra o resultado em armazenamento persistente.
3. O Core recebe um lote, verifica dispositivo, evento e reserva e confirma o débito uma única vez. O Screen remove da fila ativa apenas itens confirmados.
4. O painel separa entrega validada, saldo reservado e unidades livres. A perda de uma resposta não autoriza um novo débito.

## Limites de confiança

Separar dados e chaves de desenvolvimento, homologação, produção e uso local opcional. Usar [Supabase Cloud DEV](ADR-001.md) para desenvolvimento e bases descartáveis para reconstrução em CI. RLS por perfil e empresa. Identificadores UUID, eventos com hora UTC, apresentação local, valores em centavos, regras versionadas, estornos auditáveis. Testar com GitHub Actions, Vitest, Playwright, JUnit, Compose UI Test, Espresso quando aplicável, Bruno, pgTAP, k6 e axe-core. Regras do produto em [regras de negócio](../business-rules/README.md).
