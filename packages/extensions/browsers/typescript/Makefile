V2 = dist/v2
V3 = dist/v3
ARTIFACTS = ../download
NAME = github-companion
UNAME_S := $(shell uname -s)
ifeq ($(UNAME_S),Linux)
  CHROME := google-chrome
else
  CHROME := "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
endif

.PHONY: build package zip xpi crx lint lint-check typecheck test test-coverage format format-check clean

# Build both web-extension variants with webpack into dist/v2 and dist/v3.
build: typecheck
	pnpm exec rimraf $(V2) $(V3)
	pnpm exec webpack --config webpack.config.ts

# Package both variants as .zip, .xpi and .crx into ../download/.
package: build zip xpi crx

zip:
	mkdir -p $(ARTIFACTS)
	rm -f $(ARTIFACTS)/$(NAME)-v2.zip $(ARTIFACTS)/$(NAME)-v3.zip
	cd $(V2) && zip -r $(CURDIR)/$(ARTIFACTS)/$(NAME)-v2.zip .
	cd $(V3) && zip -r $(CURDIR)/$(ARTIFACTS)/$(NAME)-v3.zip .

xpi:
	mkdir -p $(ARTIFACTS)
	pnpm exec web-ext build --source-dir $(V2) --artifacts-dir $(ARTIFACTS) --filename $(NAME)-v2.xpi --overwrite-dest
	pnpm exec web-ext build --source-dir $(V3) --artifacts-dir $(ARTIFACTS) --filename $(NAME)-v3.xpi --overwrite-dest

crx:
	@if command -v $(CHROME) >/dev/null 2>&1; then \
		mkdir -p $(ARTIFACTS); \
		$(CHROME) --pack-extension=$(CURDIR)/$(V2); \
		mv $(V2).crx $(ARTIFACTS)/$(NAME)-v2.crx; \
		$(CHROME) --pack-extension=$(CURDIR)/$(V3); \
		mv $(V3).crx $(ARTIFACTS)/$(NAME)-v3.crx; \
		rm -f $(V2).pem $(V3).pem; \
	else \
		echo "Warning: Chrome not found at $(CHROME). Skipping CRX packaging."; \
	fi

lint:
	pnpm exec eslint "{src,apps,libs,test}/**/*.ts" --fix

lint-check:
	pnpm exec eslint "{src,apps,libs,test}/**/*.ts"

typecheck:
	pnpm exec tsc -p tsconfig.json --noEmit

test:
	pnpm exec vitest run --coverage

test-coverage:
	pnpm exec vitest run --coverage

format:
	pnpm exec prettier --cache --write .

format-check:
	pnpm exec prettier --cache --check .

clean:
	pnpm exec rimraf dist coverage
