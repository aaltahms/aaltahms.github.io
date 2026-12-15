.PHONY: build serve

build:
	python3 scripts/build.py

serve: build
	python3 -m http.server --bind 127.0.0.1 --directory build 4325
