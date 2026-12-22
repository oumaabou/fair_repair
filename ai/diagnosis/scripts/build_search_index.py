"""Create (or refresh) the Azure AI Search index from ai/knowledge-base/*.md.

  python scripts/build_search_index.py

Needs AZURE_SEARCH_ENDPOINT and AZURE_SEARCH_KEY (an admin key) in the environment.
One search document per section of each page. Re-run after editing the knowledge base.
"""
import os
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from pipeline.kb import load_kb  # noqa: E402

from azure.core.credentials import AzureKeyCredential  # noqa: E402
from azure.search.documents import SearchClient  # noqa: E402
from azure.search.documents.indexes import SearchIndexClient  # noqa: E402
from azure.search.documents.indexes.models import (  # noqa: E402
    SearchableField, SearchFieldDataType, SearchIndex, SimpleField)


def main():
    endpoint, key = os.environ["AZURE_SEARCH_ENDPOINT"], os.environ["AZURE_SEARCH_KEY"]
    name = os.environ.get("AZURE_SEARCH_INDEX", "repair-kb")
    cred = AzureKeyCredential(key)

    index = SearchIndex(name=name, fields=[
        SimpleField(name="id", type=SearchFieldDataType.String, key=True),
        SimpleField(name="repairType", type=SearchFieldDataType.String, filterable=True),
        SearchableField(name="title", type=SearchFieldDataType.String),
        SearchableField(name="section", type=SearchFieldDataType.String),
        SearchableField(name="content", type=SearchFieldDataType.String, analyzer_name="en.microsoft"),
    ])
    SearchIndexClient(endpoint, cred).create_or_update_index(index)

    docs = []
    for rt, page in load_kb().items():
        for section, content in page.sections.items():
            doc_id = re.sub(r"[^A-Za-z0-9_-]", "-", f"{rt}-{section}")[:100]
            docs.append({"id": doc_id, "repairType": rt, "title": page.title, "section": section, "content": content})
    result = SearchClient(endpoint, name, cred).upload_documents(docs)
    ok = sum(r.succeeded for r in result)
    print(f"Index '{name}': uploaded {ok}/{len(docs)} sections from {len(load_kb())} pages")


if __name__ == "__main__":
    main()
