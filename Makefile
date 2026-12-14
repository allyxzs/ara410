# Makefile do ARA 410 Acessa — acessibilidade local de HTML em TypeScript.
# Node 24 com type stripping nativo: sem build, sem dependências.

.PHONY: build test demo grafico serve clean

build:
	./bin/ara410 --version

test:
	node --test tests/*.test.ts

demo:
	./bin/ara410 demo

grafico:
	./bin/ara410 grafico > assets/grafico.svg

serve:
	./bin/ara410 serve

clean:
	rm -rf node_modules dist
