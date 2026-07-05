import json
import os
import re
import threading
from typing import Any, Dict, List


class ChromaDB:
    def __init__(self, collection_name: str = 'ventureboard', data_dir: str | None = None):
        self.collection_name = collection_name
        self._data_dir = data_dir or os.path.join(os.path.dirname(__file__), '..', '..', 'data')
        self._data_path = os.path.join(self._data_dir, f'{collection_name}.json')
        self._lock = threading.RLock()
        os.makedirs(self._data_dir, exist_ok=True)
        if not os.path.exists(self._data_path):
            self._write_documents([])

    def _read_documents(self) -> List[Dict[str, Any]]:
        try:
            with open(self._data_path, 'r', encoding='utf-8') as handle:
                documents = json.load(handle)
                return documents if isinstance(documents, list) else []
        except (json.JSONDecodeError, OSError, ValueError):
            return []

    def _write_documents(self, documents: List[Dict[str, Any]]) -> None:
        temp_path = f'{self._data_path}.tmp'
        with open(temp_path, 'w', encoding='utf-8') as handle:
            json.dump(documents, handle, indent=2)
        os.replace(temp_path, self._data_path)

    def add_documents(self, documents: List[Dict[str, Any]]) -> None:
        with self._lock:
            existing = self._read_documents()
            existing.extend(documents)
            self._write_documents(existing)

    def clear(self) -> None:
        """Wipe all stored documents so the next proposal starts with a blank slate."""
        with self._lock:
            self._write_documents([])

    def search(self, query: str, limit: int = 5) -> List[Dict[str, Any]]:
        with self._lock:
            documents = self._read_documents()
            query_words = [w.lower() for w in re.findall(r'\w+', query) if len(w) > 2]
            if not query_words:
                query_words = [query.lower()]
            
            scored_docs = []
            for doc in documents:
                doc_str = json.dumps(doc).lower()
                score = sum(doc_str.count(word) for word in query_words)
                scored_docs.append((score, doc))
            
            scored_docs.sort(key=lambda x: x[0], reverse=True)
            return [doc for score, doc in scored_docs[:limit]]


class SimpleVectorStore(ChromaDB):
    pass

