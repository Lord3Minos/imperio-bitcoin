const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs/promises");

module.exports = async function runBrowser({portal, token, png, author, evidence}) {
  const {chromium} = require(process.env.PLAYWRIGHT_MODULE);
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_BIN,
    args: ["--no-sandbox","--autoplay-policy=no-user-gesture-required"]});
  try {
    const context = await browser.newContext({viewport:{width:1200,height:960}});
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    if (token) {
      await page.addInitScript(({portal,token}) => {
        if (location.origin === portal && !sessionStorage.getItem("browser-fixture")) {
          sessionStorage.setItem("imperio.session",token);
          sessionStorage.setItem("browser-fixture","1");
        }
      }, {portal,token});
    }
    await page.goto(`${portal}/curia.html#officium`);
    await page.getByRole("link",{name:/Officium/}).waitFor();
    await page.locator(".radio-summary").click();
    const radio = page.locator("[data-radio-audio]");
    await radio.evaluate(audio => { audio.muted = true; window.editorialTestRadio = audio; });
    await page.locator("[data-radio-toggle]").click();
    await page.waitForFunction(() => window.editorialTestRadio.currentTime > 0.1);
    const initialTime = await radio.evaluate(audio => audio.currentTime);
    await page.locator('[data-radio-show="minimized"]').click();
    const editor = page.locator("#article-form");
    const field = name => editor.locator(`[name=${name}]`);
    await field("title").fill("Artigo ilustrado no navegador");
    await field("excerpt").fill("Publicação de teste em Chromium");
    await field("category").selectOption("noticias");
    await field("area").selectOption("bitcoin");
    await field("markdown").fill("## Começo\n\nFim do artigo");
    await field("markdown").evaluate(textarea => textarea.setSelectionRange(10,10));
    const upload = async (destination,name,filename) => {
      const result = page.waitForResponse(response => response.url() === `${portal}/api/editorial/media` && response.request().method() === "POST");
      const buffer = filename ? await fs.readFile(path.join(__dirname,"../imperio-frontend/src/assets/img",filename)) : png;
      await page.locator(destination).setInputFiles({name,mimeType:"image/png",buffer});
      const response = await result;
      assert.equal(response.status(),200,`upload de ${name} por Vite`);
      return (await response.json()).url;
    };
    const readyImage = selector => page.waitForFunction(selector => {
      const img = document.querySelector(selector);
      return img?.complete && img.naturalWidth > 0;
    }, selector);
    const cover = await upload(".curia-media-controls input[type=file]","Capa do navegador.png","posts/analise-coldwallet-celular-velho/capa.png");
    await page.waitForFunction(cover => document.querySelector("[name=coverImage]").value===cover,cover);
    await readyImage("#curia-cover-preview img");
    await page.waitForFunction(() => !document.querySelector("#article-form").dataset.mediaBusy);
    const inline = await upload(".curia-markdown-toolbar input[type=file]","Interna do navegador.png","posts/analise-coldwallet-celular-velho/fluxo-qr.png");
    await readyImage("#curia-preview-content img");
    let markdown = await field("markdown").inputValue();
    assert(markdown.includes(inline) && markdown.indexOf(inline) < markdown.indexOf("Fim do artigo"));
    await page.waitForFunction(() => !document.querySelector("#article-form").dataset.mediaBusy);
    await page.getByRole("link",{name:/Tabularium Acervo/}).focus();
    await page.keyboard.press("Enter");
    await page.getByLabel("Selecionar imagem do acervo").selectOption(inline);
    await readyImage(".curia-media-inspector img");
    if (evidence) await page.screenshot({path:path.join(evidence,"tabularium.png")});
    await page.getByRole("button",{name:"Inserir no texto",exact:true}).click();
    markdown = await field("markdown").inputValue();
    assert.equal(markdown.split(inline).length,3);
    assert(await radio.evaluate((audio, initial)=>audio===window.editorialTestRadio && audio.currentTime>initial && !audio.paused,initialTime));
    await page.getByRole("button",{name:"Prévia",exact:true}).click();
    assert(await field("markdown").isHidden());
    await page.getByRole("button",{name:"Markdown",exact:true}).click();
    assert(await page.locator("#curia-preview-content").isHidden());
    await page.getByRole("button",{name:"Dividido",exact:true}).click();
    const frameUrl = "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ";
    const vimeoUrl = "https://player.vimeo.com/video/123456789";
    const externalImage = "https://images.example.org/editorial.png";
    for (const url of [frameUrl,vimeoUrl])
      await context.route(url,route=>route.fulfill({contentType:"text/html",body:"<p>Player de teste</p>"}));
    await context.route(externalImage,route=>route.fulfill({contentType:"image/png",body:png}));
    markdown += `\n\n[YouTube](https://youtu.be/dQw4w9WgXcQ "video")\n\n[Vimeo](https://vimeo.com/123456789 "video")\n\n[Host externo](https://example.org/ "video")\n\n![Imagem externa](${externalImage})`;
    await field("markdown").fill(markdown);
    await page.locator("#curia-preview-content iframe").first().waitFor();
    assert.deepEqual(await page.locator("#curia-preview-content iframe").evaluateAll(frames=>frames.map(frame=>frame.src)),[frameUrl,vimeoUrl]);
    await page.locator('#curia-preview-content img[alt="Imagem externa"]').scrollIntoViewIfNeeded();
    await readyImage('#curia-preview-content img[alt="Imagem externa"]');
    await page.getByText("Alterações não salvas",{exact:true}).waitFor();
    if (evidence) {
      await page.locator(".curia-writing-workspace").scrollIntoViewIfNeeded();
      await page.screenshot({path:path.join(evidence,"officium-midia.png")});
    }
    await editor.locator("#curia-save").click();
    await page.getByText("Rascunho salvo no Editorial.",{exact:true}).waitFor();
    await page.locator("#article-form:not([inert])").waitFor();
    await field("excerpt").fill("Alteração para testar recuperação da sessão");
    await page.waitForFunction(() => Object.keys(sessionStorage).some(key =>
      key.startsWith("imperio.editorial.unsaved.") && sessionStorage.getItem(key).includes("Alteração para testar")));
    page.once("dialog",dialog=>dialog.accept());
    await page.reload();
    await page.getByRole("button",{name:"Recuperar alterações desta sessão"}).click();
    await page.getByText("Alterações recuperadas. Revise o conteúdo e salve.",{exact:true}).waitFor();
    assert.equal(await field("excerpt").inputValue(),"Alteração para testar recuperação da sessão");
    await editor.locator("#curia-save").click();
    await page.getByText("Rascunho salvo no Editorial.",{exact:true}).waitFor();
    await page.getByRole("link",{name:/Publicationes/}).click();
    const draft = page.locator(".curia-publication-card").filter({hasText:"Artigo ilustrado no navegador"});
    await draft.getByRole("button",{name:"Editar rascunho"}).click();
    await page.waitForFunction(cover => document.querySelector("[name=coverImage]").value===cover,cover);
    assert.equal(await field("markdown").inputValue(),markdown);
    await readyImage("#curia-preview-content img");
    await editor.locator("button[name=publish]").click();
    await page.getByText("Artigo publicado no portal.",{exact:true}).waitFor();
    await page.getByRole("link",{name:/Publicationes/}).click();
    await draft.getByRole("link",{name:"Ler publicação"}).click();
    await readyImage(".post-editorial-cover");
    await readyImage("[data-post-content] img");
    const publicPost = page.url();
    await page.getByRole("link",{name:"Colunista da Curia",exact:true}).click();
    await page.getByRole("button",{name:"Editar perfil público",exact:true}).waitFor();
    await page.getByText("Minha conta",{exact:true}).click();
    await page.getByRole("link",{name:"Meu perfil público"}).waitFor();
    await page.getByRole("button",{name:"Sair",exact:true}).click();
    await page.waitForFunction(() => !sessionStorage.getItem("imperio.session"));
    await page.goto(`${portal}/autor.html?slug=${encodeURIComponent(author)}`);
    await page.getByText("Biografia de ensaio acadêmico",{exact:true}).waitFor();
    assert.equal(await page.getByRole("button",{name:"Editar perfil público",exact:true}).count(),0);

    const routes = require("../imperio-frontend/src/pages/routes.json");
    await page.setViewportSize({width:390,height:844});
    await page.locator("[data-appearance] summary").click();
    for (const theme of ["dark", "light", "auto"]) {
      await page.locator("#site-theme").selectOption(theme);
      assert.equal(await page.locator("html").getAttribute("data-theme"),theme);
      for (const accent of ["ouro-imperial","carmesim","escarlate","purpura-imperial","solferino"]) {
        await page.locator(`[name=acento][value=${accent}]`).check();
        assert.equal(await page.locator("html").getAttribute("data-accent"),accent);
      }
    }
    for (const route of routes) {
      const u = route === "post" ? publicPost : route === "autor" ? `${portal}/autor.html?slug=${author}` : `${portal}/${route}.html`;
      assert((await page.goto(u)).ok(),route);
      await page.locator("main").waitFor();
      await page.evaluate(() => document.fonts.ready);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `transbordamento em ${route}`);
    }
    console.log("PASS · Chromium com Vite e HTTP real, áudio, acervo, vídeo permitido, recuperação, publicação, Conta/Autor e 14 rotas a 390 px");
  } finally {
    await browser.close();
  }
};
