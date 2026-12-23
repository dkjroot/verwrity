"""Rebuild the bundled spelling list from checksum-verified local ESDB sources.

Run: python -m scripts.generate_spelling_dictionary SOURCE_DIRECTORY
Source downloads are a separate, explicit maintenance action; this script and
the application never download dictionaries at runtime.
"""

import argparse
from hashlib import sha256
from pathlib import Path

from verwrity.analysis.spelling import WORD_RE


RELEASE = "rel-2026.02.25"
REVISION = "71d7dd07676edb60ade43552e10b41314b7e9287"
BASE_URL = f"https://raw.githubusercontent.com/en-wl/wordlist-diff/{RELEASE}"
LICENCE_SHA256 = "090575a131b4260926c7a6b30a90aca0f5db5fbb5c46778e0c5855227bf6ebc3"
SOURCES = {
    "en_US.txt": "4ff7e0b6d86763e1e042ffd746e94cdf4432618702deac303a1669e2a838db04",
    "en_GB-ise.txt": "82b22843c9958a1efac291e0ea7dbef22ce227dd4e5ca0fd84043cbc62e0a4f1",
    "en_GB-ize.txt": "3ba9391531797b64bf48864f0921de2277596aee06c81e0c44118890338218f7",
    "en_CA.txt": "905b1b6b0a98fcb3701c9c59290a090a4d6ab9127809017fefacbe9c2c6f15a4",
    "en_AU.txt": "d115ebf51c6dcd819c8624019b762c59e185a5c875b97247e5ad2d3d8efe6c1d",
}
# Only take documented derivatives of adjectives already in the standard
# dictionary. Combining the entire large lists hides typos such as "calender".
LARGE_SOURCES = {
    "en_US-large.txt": "fa1f9a1382df724be887d3a5d2d743095e6f33fc0949ebb22415c1554bb42fa7",
    "en_GB-large.txt": "cde5031d8719181cb03c045c4af1e7c20052e9afe09118c5a5e616beed95ea61",
    "en_CA-large.txt": "745afe309e19ec770de54e63838db3e787030c4cdd254537414de8f2db0c176a",
    "en_AU-large.txt": "d233225d5087f2299ae44efac933d3f00b74a5dffb6453528bdd3ef7cd71be99",
}
ADJECTIVE_ENDINGS = ("al", "ful", "less", "ous", "ive", "ish", "ing", "ent", "ed", "able", "ible")
# Additional established words and current place names missing from the
# standard lists. Include verb forms explicitly so they are suggestions too.
SUPPLEMENT = {
    "bloviate", "bloviated", "bloviates", "bloviating", "bloviation", "bloviator",
    "performatively", "performativity",
    "bakhmut", "cherkasy", "chernihiv", "chornobyl", "dnipro", "kharkiv", "kherson",
    "kramatorsk", "luhansk", "lviv", "mykolaiv", "odesa", "sumy", "vinnytsia", "zaporizhzhia",
}
# These valid entries from Verwrity's previous SCOWL list fall outside the new
# standard lists. Preserve them so this update does not regress old projects.
COMPATIBILITY_WORDS = {"kiev", "reactance", "trabecula"}
DEFAULT_OUTPUT = Path(__file__).resolve().parents[1] / "verwrity" / "analysis" / "data"


def verified_words(directory: Path, sources: dict[str, str]):
    for name, expected in sources.items():
        data = (directory / name).read_bytes()
        if sha256(data).hexdigest() != expected:
            raise ValueError(f"Source checksum mismatch: {name}")
        yield from data.decode("utf-8").splitlines()


def generated_files(source_directory: Path) -> dict[str, bytes]:
    words = {word.replace("’", "'").casefold() for word in verified_words(source_directory, SOURCES)
             if WORD_RE.fullmatch(word)}
    derivatives = set()
    for word in verified_words(source_directory, LARGE_SOURCES):
        if len(word) < 8 or not word.islower() or not word.isalpha():
            continue
        for suffix in ("ly", "ness"):
            base = word.removesuffix(suffix)
            if base != word and base.endswith(ADJECTIVE_ENDINGS) and base in words:
                derivatives.add(word)
    # This uncommon variant also matches the -ent rule, but is far more
    # useful to flag as a likely misspelling of "accidentally".
    extra = derivatives - words - {"accidently"}
    words.update(extra, SUPPLEMENT)
    # The checker already recognizes possessives of every known base form.
    # Keep contractions/other entries when their stripped base is absent.
    words = {word for word in words if not (word.endswith("'s") and word[:-2] in words)}
    words.update(COMPATIBILITY_WORDS)
    output = ("\n".join(sorted(words)) + "\n").encode("utf-8")
    licence = (source_directory / "Copyright").read_bytes()
    if sha256(licence).hexdigest() != LICENCE_SHA256:
        raise ValueError("Source checksum mismatch: Copyright")
    provenance = (
        "Verwrity English spelling word list\n"
        f"Upstream: English Speller Database (ESDB, formerly SCOWLv2) {RELEASE}\n"
        f"Generated-output repository revision: {REVISION}\n"
        "Source: https://wordlist.aspell.net/dicts/\n"
        "Retrieved: 2026-12-23\n"
        "Vocabulary level: standard size 60; US, GB (-ise and -ize), CA, AU.\n"
        "Policy: recognize these dialects together; spelling does not enforce dialect consistency.\n"
        f"Size 70 supplement: {len(extra)} additional lowercase -ly and -ness forms of standard entries.\n"
        "Use only alphabetic forms of at least eight letters with the adjective endings in the generator.\n"
        "Exclude accidently so the checker can suggest accidentally.\n"
        f"Verwrity vocabulary additions: {', '.join(sorted(SUPPLEMENT))}.\n"
        "Do not merge WordNet or entire size-70/80/95 lexicons into this default.\n"
        "Larger lexicons admit more rare words that can conceal ordinary typing mistakes.\n"
        "Normalization: retain complete tokenizable entries; normalize apostrophes,\n"
        "casefold, deduplicate, omit redundant possessives, sort, UTF-8 with LF.\n"
        "Compatibility entries retained from the previous SCOWL list: kiev, reactance, trabecula.\n"
        "Previous source: https://github.com/ArmiKorhonen/SCOWL-wordlist\n"
        f"Generated entries: {len(words)}\n"
        f"Generated SHA-256: {sha256(output).hexdigest()}\n\n"
        "Input files and SHA-256:\n"
        + "".join(f"{BASE_URL}/{name}\n  {digest}\n" for name, digest in (SOURCES | LARGE_SOURCES).items())
        + f"{BASE_URL}/Copyright\n  {LICENCE_SHA256}\n"
        + "\nFull upstream permission, attribution and disclaimers: SCOWL_LICENSE.txt.\n"
        "The generated list permits commercial use and remains application analysis data.\n"
        "User/project dictionaries and manuscript data are independent.\n\n"
        "Rebuild: download the input files above and Copyright from the same release\n"
        "into a local source directory, then run:\n"
        "  python -m scripts.generate_spelling_dictionary SOURCE_DIRECTORY\n"
        "Add --check to verify a rebuild without changing bundled files.\n"
        "No network requests occur in the generator or during spelling analysis.\n"
    ).encode("utf-8")
    return {"english_words.txt": output, "SCOWL_LICENSE.txt": licence, "SPELLING_SOURCE.txt": provenance}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source_directory", type=Path)
    parser.add_argument("--output-directory", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    generated = generated_files(args.source_directory)
    for name, data in generated.items():
        if args.check:
            if (args.output_directory / name).read_bytes() != data:
                raise SystemExit(f"Bundled file differs from its sources: {name}")
        else:
            args.output_directory.mkdir(parents=True, exist_ok=True)
            (args.output_directory / name).write_bytes(data)
    print("Verified spelling dictionary." if args.check else "Generated spelling dictionary.")


if __name__ == "__main__":
    main()
