import { useEffect, useState } from "react";

function openFiles() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("banlian.course-files", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("files");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function accessFile(id, mode, run) {
  const db = await openFiles();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction("files", mode);
      const request = run(transaction.objectStore("files"), id);
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export function saveCourseFile(id, file) {
  return accessFile(id, "readwrite", (files, key) => files.put(file, key));
}

export function removeCourseFile(id) {
  return accessFile(id, "readwrite", (files, key) => files.delete(key));
}

export function useCourseFile(id) {
  const [version, setVersion] = useState(0);
  const [stored, setStored] = useState(null);
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    let url;
    accessFile(id, "readonly", (files, key) => files.get(key))
      .then((file) => {
        if (cancelled) return;
        url = file && URL.createObjectURL(file);
        setStored({ id, version, url });
      })
      .catch(() => {
        if (!cancelled) setStored({ id, version, url: null });
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, version]);
  const current = stored?.id === id && stored.version === version;
  return {
    loading: Boolean(id) && !current,
    url: current ? stored.url : null,
    refresh: () => setVersion((value) => value + 1),
  };
}
