![The same question asked in English, Hinglish and Devanagari, with the right section of the law found, lost and found again](media/demo.gif)

# Right Page

A multilingual search model found the right section of an Indian law for 22 of 40 questions in English and 21 in Hindi written in Devanagari. For the same Hindi typed in English letters, it found 10.

**[Ask the law a question](https://ishu-dev.github.io/right-page/)**

Many document chatbots search first and then let a language model write the answer. If the search brings back the wrong page, the answer starts from the wrong page. This project tests only that search step, on the Digital Personal Data Protection Act, 2023.

## Results

Right section in the top three, out of 40 questions:

| Search | English | Hinglish | Devanagari |
|---|---|---|---|
| Keywords (BM25) | 11 | 6 | 0 |
| English AI model | **26** | 12 | 6 |
| Multilingual AI model | 22 | 10 | 21 |
| English model + keywords | 24 | 10 | 6 |
| Multilingual model + keywords | 20 | 10 | 20 |

These rows search the law in pieces of about 120 words. The page also lists results for whole sections, which were lower in most cases.

What I would take from it:

- **Test in the script people type.** With the multilingual model, 13 questions were found only in Devanagari and 2 only in Hinglish (exact sign test, p = 0.007).
- **Converting Hinglish to Devanagari before searching looks worth trying.** The Devanagari questions here were converted carefully by hand. An automatic converter will make mistakes, so expect less than 21.
- **Adding keywords did not help here.** Everyday questions share few words with the law, so the keyword half mostly added noise.
- **Even the best setup missed 14 of 40.** Look at the misses before trusting a chatbot built this way.

## Limits

- 40 questions on one law is small. A difference of two or three questions means little.
- An AI assistant (Claude) wrote and labelled the questions, and no lawyer has checked them. Each label carries a phrase from the section, and a test confirms the phrase is there. Some questions could fairly be answered by a second section.
- Two small models were tested: [all-MiniLM-L6-v2](https://huggingface.co/Xenova/all-MiniLM-L6-v2) and [multilingual-e5-small](https://huggingface.co/Xenova/multilingual-e5-small). Larger ones may do better.
- The law's text comes from the [Gazette PDF](https://www.meity.gov.in/static/uploads/2024/06/2bf1f0e9f04e6fb4f8fef35e82c42aa5.pdf). It may have been amended since. This is not legal advice.

## Run it

```sh
python3 -m http.server 8471 -d docs      # the page
npm test                                 # no packages needed

npm i --no-save @huggingface/transformers@4.3.2
node tools/measure.mjs node_modules/@huggingface/transformers/dist/transformers.node.mjs docs/results.json
```

To test your own document, replace `docs/act.json` and `docs/questions.json` and run the last command. The browser test in `tests/browser.mjs` needs playwright-core and Chrome.

The idea came from a reel by [@bashi_fuirkashi](https://www.instagram.com/reel/DdCR1flAqPb/) listing retrieval evaluation as a project for learning AI engineering.

MIT licence for the code.
