# ⛽ ConsumoCombustível

Calculadora gratuita para descobrir **quanto seu carro realmente consome** — em **km/L**, do jeito que brasileiro pensa —, quanto custa cada viagem e se compensa abastecer com **gasolina ou etanol**. Feita para quem viaja: planeja as paradas, soma os pedágios e funciona **offline** na estrada.

👉 **Use agora:** https://fabiofmiranda.github.io/consumocombustivel/

Sem cadastro: funciona direto no navegador do celular ou do computador. Toque em **"Instalar app"** para colocar na tela inicial e usar sem internet. Seus dados ficam salvos **apenas no seu aparelho** (localStorage).

## Funcionalidades

- **Calculadora de consumo** — distância + litros gastos → consumo em **km/L** (destaque) e L/100 km, classificação de eficiência, autonomia estimada e, informando o preço do litro, **custo por km** e custo da viagem. Aceita km/milhas e litros/galões.
- **Gasolina ou etanol?** — pela regra dos 70% ou, melhor ainda, com o **consumo real do seu carro** em cada combustível: mostra o custo por km de cada um e a **economia a cada 1.000 km**.
- **Custo total da viagem** — distância + consumo médio + preço + **pedágios** = custo total de verdade, com ida e volta, divisão entre passageiros e **comparação carro x ônibus x avião** (qual sai mais barato e por quanto). Resultado compartilhável no **WhatsApp**.
- **Planejador de paradas** — distância, consumo, tamanho do tanque e nível atual → **quantas paradas** para abastecer, **de quantos em quantos km**, em que km parar e o custo estimado, já contando uma **reserva de segurança de 10% do tanque**. Também compartilha no WhatsApp.
- **Meus veículos** — salve carro, moto etc. com o consumo médio de cada um e preencha as calculadoras com um toque.
- **Registro de abastecimento por odômetro** — anote cada abastecimento; entre dois tanques cheios o site calcula seu **consumo real** automaticamente (incluindo abastecimentos parciais no meio) e salva no histórico se você quiser.
- **Histórico de viagens** — salve cada medição, veja a **evolução do consumo em gráfico**, exclua itens e **exporte tudo em CSV** (abre no Excel/Google Planilhas).
- **Estatísticas** — consumo médio (km/L e L/100 km), melhor e pior consumo, distância e combustível totais, custo total e **custo médio por km**.
- **Dicas de economia** na estrada e ligação com o [**Rota e Destino**](https://rotaedestino.com.br) para planejar o destino.
- **PWA/offline** — instalável como app (manifest + service worker); depois da primeira visita, abre e calcula sem internet.

## Como medir o consumo do seu carro

1. Encha o tanque até o automático desligar e anote o odômetro no **Registro de abastecimento**.
2. Rode normalmente (pode abastecer parcial no meio, é só registrar).
3. Complete o tanque de novo e registre odômetro + litros. O site mostra seu **consumo real** em km/L.
4. Repita algumas vezes para ter uma média confiável — e salve o veículo com essa média.

## Tecnologias

HTML, CSS e JavaScript puros (sem frameworks e sem build), hospedado no **GitHub Pages**. Tema escuro responsivo, pensado primeiro para o celular, com PWA (manifest + service worker) para uso offline.

## Autor

Feito por **[Fabio Miranda](https://github.com/fabiofmiranda)** — engenheiro de software, Barbacena (MG).

Sugestões e melhorias são bem-vindas: abra uma *issue* neste repositório.
