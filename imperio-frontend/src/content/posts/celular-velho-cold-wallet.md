# Por que usar um celular velho pode ser a melhor opção para cold wallet

> **Tese:** um celular antigo, “burro” e isolado pode ser mais seguro do que um hardware caro — **se** você montar o fluxo certo (offline de verdade) e entender as limitações.

---

## A ideia em uma frase

**Transformar um smartphone velho em um cofre offline**, que só assina transações e nunca toca na internet — enquanto um segundo dispositivo (online) só prepara e transmite.

---

## O “por quê” técnico (sem romantização)

### 1) Superfície de ataque menor (quando você isola de verdade)
Um celular velho **pode virar uma máquina dedicada**:
- Sem SIM
- Sem Wi-Fi
- Sem Bluetooth
- Sem apps desnecessários
- Sem navegador, sem redes, sem “login em nada”

Isso reduz a chance de:
- phishing via navegador
- malware via download
- spyware via permissões
- apps abusando de acessos

> O detalhe que mata: **não é “celular velho” que protege — é o isolamento disciplinado.**

---

### 2) Zero “supply chain drama” (você controla o que instala)
Em hardware wallets, você confia no fornecedor, logística, firmware, cadeia de produção e entrega.

Num celular velho:
- você escolhe o SO (ou mantém e “congela” o que já está funcionando)
- você escolhe o app de assinatura
- você decide o fluxo de atualização (geralmente: **não atualizar** depois de estabilizar)

---

### 3) UX melhor (e isso é segurança)
A maioria perde dinheiro por erro humano, não por “hacker russo”.
O celular tem:
- tela maior
- teclado decente
- leitura de QR ótima
- câmera integrada

Isso diminui:
- chance de assinar coisa errada
- chance de copiar endereço errado
- chance de confundir taxa, rede, outputs

---

### 4) Custo/benefício brutal (especialmente pra quem está começando)
Se a pessoa tem **um aparelho parado**:
- custo quase zero
- curva de aprendizado suave
- dá pra ter redundância (dois aparelhos velhos iguais)

E o dinheiro que “iria” pra hardware wallet pode ir para:
- **mais sats**
- backup melhor (metal)
- um segundo backup geográfico

---

## O modelo mental correto: 2 dispositivos + QR

Você vai operar assim:

1. **Dispositivo online** (seu celular normal ou PC)
   - cria a transação
   - gera QR da transação “não assinada”
2. **Celular velho offline**
   - lê o QR
   - assina
   - mostra QR da transação assinada
3. **Dispositivo online**
   - lê o QR assinado
   - transmite para a rede

### Diagrama (imagem local)
![Fluxo offline com QR](../assets/img/posts/analise-coldwallet-celular-velho/fluxo-qr.png)

> **Dica editorial:** se você ainda não tem essa imagem, deixe o caminho mesmo assim e depois coloque o arquivo.

---

## O que você precisa instalar (mínimo)
- Um app wallet que suporte **PSBT** e **assinatura offline por QR**
- Uma forma de “watch-only” (carteira de observação) no dispositivo online

### Exemplos (links)
- **Electrum (desktop)** – muito usado para watch-only e PSBT:
  https://electrum.org/
- **Sparrow Wallet (desktop)** – excelente para PSBT e organização:
  https://sparrowwallet.com/
- **BlueWallet (mobile)** – tem modo watch-only e bons fluxos (verifique suporte PSBT conforme seu uso):
  https://bluewallet.io/

> Eu não estou dizendo “use X”. Estou dizendo: **o requisito é PSBT + offline real**.

---

## Tutorial (alto nível) — setup seguro em 12 passos

1. Pegue o celular velho e faça **reset de fábrica**.
2. Ligue e configure **sem chip** (sem SIM).
3. Desative tudo:
   - Wi-Fi
   - Bluetooth
   - NFC
   - localização
4. Ative modo avião e **depois desative manualmente Wi-Fi/Bluetooth** (alguns aparelhos religam).
5. Instale o app wallet **uma única vez** (idealmente via APK verificado / loja confiável).
6. Gere a seed **offline**.
7. Anote a seed com calma e faça backup:
   - papel bom + caneta permanente
   - ou placa de metal
8. Crie uma carteira “watch-only” no dispositivo online usando xpub/descriptor.
9. Faça uma transação pequena de teste.
10. Assine offline via QR (PSBT) e transmita online.
11. Depois de validar o fluxo, **congele o aparelho**: não instala mais nada.
12. Guarde como cofre: desligado, protegido, sem uso diário.

---

## Erros que destroem a proposta (não faça)

### ❌ “Offline” com Wi-Fi ligado
Se o celular toca na internet, você perdeu o principal benefício.

### ❌ Seed digitada em PC/celular online “só pra facilitar”
Isso é o clássico “roubo por comodidade”.

### ❌ Backup sem redundância
Um único papel = um único ponto de falha.
Tenha:
- 2 cópias físicas
- em locais diferentes
- com proteção contra fogo/água

### ❌ Aparelho com ROM “tuneada” de procedência duvidosa
Custom ROM é poderoso, mas **você precisa saber o que está fazendo**.
Se não sabe: mantenha simples.

---

## Limitações (vamos ser honestos)

- Celular velho pode ter:
  - bateria degradada (resolva com manutenção)
  - câmera ruim (QR pode ficar mais chato)
  - sistema antigo (não atualiza)

A compensação é: **o dispositivo não precisa ser “moderno”, precisa ser “dedicado e isolado”.**

---

## Links úteis (vídeos e referências)
### Vídeos (YouTube)
- PSBT / Offline signing explicação geral (busca):
  https://www.youtube.com/results?search_query=PSBT+offline+signing+QR+bitcoin
- Sparrow Wallet PSBT offline (busca):
  https://www.youtube.com/results?search_query=Sparrow+Wallet+PSBT+airgapped
- Electrum PSBT tutorial (busca):
  https://www.youtube.com/results?search_query=Electrum+PSBT+tutorial

> Eu deixei como “busca” porque você pode escolher os vídeos que combinam com sua linha editorial.

### Imagens locais sugeridas (pra você criar depois)
- `../assets/img/posts/analise-coldwallet-celular-velho/fluxo-qr.png`
- `../assets/img/posts/analise-coldwallet-celular-velho/checklist-offline.png`
- `../assets/img/posts/analise-coldwallet-celular-velho/backup-metal.png`

---

## Conclusão: por que isso é bom *de verdade*
Celular velho como cold wallet é bom porque:
- te obriga a separar “assinar” de “transmitir”
- diminui a chance de você se sabotar por pressa
- é barato e replicável
- cria um ritual de segurança (e ritual bem feito vale mais do que gadget caro)

**Se você quer soberania, comece dominando o processo — não comprando fetiche.**
