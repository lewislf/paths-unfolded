# Caminhos Revelados

Corredor 3D das turmas de Ciência da Computação (2006 a 2013, 2015 e 2019 a 2021) e Engenharia de Computação (2005 a 2021) da Ufes, com menu inicial para escolher o curso (`?curso=ccomp` ou `?curso=eng-comp`): cada porta é uma turma. Com E na porta, a sala é pintada com aquela turma, cada aluno numa carteira, com a ficha do que aconteceu depois do curso, e o quadro com os números da turma. Em CComp, a de 2015 é a estudada a fundo; as outras (e todas as de EngComp) têm ficha resumida (desfecho, faixa de nota quando houver, TI, setor, país, pós). A versão pública não traz nome de pessoa nem de empresa.

Site: https://lewislf.github.io/paths-unfolded/

## Pastas

- `index.html`: a página, só a estrutura.
- `css/estilo.css`: estilo da página e do livro.
- `js/main.js`: o laço do jogo; importa os módulos na ordem em que o mundo é montado.
- `js/dados.js`: a turma que está na sala (`T`); `carregaTurma(ano)` lê `dados/fichas.json` e `dados/quadro.json` para 2015 (ou as versões `-previa` com `?previa`) e `dados/turmas/<ano>.json` para as outras.
- `js/cena.js`, `js/pincel.js`, `js/luz.js`, `js/shaders.js`: renderer, textura do pincel, lâmpadas e shaders da pintura.
- `js/pincelada.js`: pinta uma geometria com pinceladas (`pintar`, `caixa`, `plano`, `add`).
- `js/corredor.js`, `js/sala.js`, `js/carteiras.js`: o prédio, a sala com a lousa e as carteiras.
- `js/gente.js`: alunos, professor e a pessoa que anda; `montaTurma()` desmonta a turma anterior e pinta a atual, com as fichas nas mesas e o destaque por categoria.
- `js/andar.js`: onde dá para andar.
- `js/controles.js`: teclado, mouse, câmera, o livro da ficha, a lousa e a entrada pelas portas (`entra`, `sai`): há uma sala só, e quem sai dela volta à porta por onde entrou.
- `js/musica.js`: a música, gerada com Web Audio.
- `dados/`: fichas e quadro gerados. Os `*-previa.json` têm nomes e ficam fora do git.
- `assets/modelos/`: personagens e animações (Quaternius, CC0).
- `scripts/gerar-fichas.py`: gera `dados/` a partir dos arquivos brutos, que ficam fora do repo (`../coorte.csv`, `../grafo/`, `../empresas-genericas.csv`, `../relatorio/trajetorias.py`).
- `scripts/gerar-turmas.py`: gera `dados/turmas/<ano>.json` a partir da varredura em `../turmas/` (fora do repo), só com campos estruturados.
- `scripts/servir.py`: servidor local sem cache.

## Rodar local

    python3 scripts/gerar-fichas.py
    python3 scripts/gerar-turmas.py
    python3 scripts/servir.py . 8765

e abrir http://localhost:8765/. O GitHub Pages publica o branch `main` direto, sem build.

Para conferir: `?sala=2009` entra direto na sala de uma turma; `?sala=2006&lousa=1` já abre a lousa na página 2.
