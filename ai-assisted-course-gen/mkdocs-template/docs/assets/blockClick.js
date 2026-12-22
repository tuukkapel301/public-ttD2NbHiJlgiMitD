console.log(
  "BLOCK AI v1.0 SCRIPT loaded at",
  new Date().toISOString()
);

/* ----------------------------------
   Yhteiset apufunktiot
---------------------------------- */

function getFilePathFromLocation() {
  let filePath = window.location.pathname.replace(/^\/+/, "");

  if (filePath === "" || filePath === "/") {
    filePath = "index.md";
  } else {
    if (filePath.endsWith("/")) filePath = filePath.slice(0, -1);
    if (!filePath.endsWith(".md")) filePath = `${filePath}.md`;
  }

  return filePath;
}

function getFilePathFromMeta() {
  const meta = document.querySelector('meta[name="md-path"]');
  return meta?.getAttribute("content") || "index.md";
}


/* ----------------------------------
   1️⃣ YKSITTÄISEN BLOKIN KLIKKAUS
---------------------------------- */

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll("[data-block-id]").forEach(el => {
    el.addEventListener("click", async () => {

      const blockId = el.dataset.blockId;
      const blockText = el.innerText.trim();
      const filePath = getFilePathFromMeta();

      const question = prompt("Kysy AI:lta tästä tekstistä:");
      if (!question) return;

      try {
        const res = window.parent.postMessage(
          {
            type: "AI_BLOCK_QUESTION",
            payload: {
              blockId,
              blockText,
              filePath,
              question
            }
          },
          "*"
        );

      } catch (err) {
        console.error(err);
        alert("Virhe AI-kyselyssä.");
      }
    });
  });
});

/* ----------------------------------
   2️⃣ USEAN BLOKIN VALINTA + KYSYMYS
---------------------------------- */

document.addEventListener("DOMContentLoaded", () => {

  let pendingSelectionRange = null;

  function getBlocksIntersectingSelection(range) {
    const blocks = [];

    document.querySelectorAll("[data-block-id]").forEach(block => {
      try {
        if (range.intersectsNode(block)) {
          blocks.push(block);
        }
      } catch (e) {}
    });

    return blocks;
  }

  function isNodeInsideBlock(node) {
    return node.nodeType === Node.ELEMENT_NODE
      ? node.closest("[data-block-id]")
      : node.parentElement?.closest("[data-block-id]");
  }

  document.addEventListener("mouseup", () => {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;

    const selectedText = selection.toString().trim();

    if (selectedText.length < 3) {
      pendingSelectionRange = null;
      return;
    }

    pendingSelectionRange = selection.getRangeAt(0).cloneRange();
  });

  document.addEventListener("mousedown", (e) => {
    if (!pendingSelectionRange) return;
    if (!e.target.closest("[data-block-id]")) {
      pendingSelectionRange = null;
      window.getSelection().removeAllRanges();
    }
  });

  document.addEventListener("mousedown", async (e) => {
    if (!pendingSelectionRange) return;

    const pos = document.caretPositionFromPoint(e.clientX, e.clientY);
    if (!pos) return;

    const clickRange = document.createRange();
    clickRange.setStart(pos.offsetNode, pos.offset);
    clickRange.collapse(true);

    const clickNode = clickRange.startContainer;

    const blockEl = isNodeInsideBlock(clickNode);
    if (!blockEl) return;
    if (!pendingSelectionRange.intersectsNode(blockEl)) return;

    e.preventDefault();

    const blocks = getBlocksIntersectingSelection(pendingSelectionRange);
    if (blocks.length === 0) return;

    const blockData = blocks.map(b => ({
      id: b.dataset.blockId,
      text: b.innerText.trim()
    }));


    const question = prompt(
      `Kysy AI:lta ${blockData.length} lohkosta:`
    );
    if (!question) return;

    const filePath = getFilePathFromMeta();

    try {
      const res = window.parent.postMessage(
        {
          type: "AI_BLOCK_QUESTION",
          payload: {
            blocks: blockData,
            filePath,
            question
          }
        },
        "*"
      );

    } catch (err) {
      console.error(err);
      alert("Virhe AI-kyselyssä.");
    } finally {
      pendingSelectionRange = null;
      window.getSelection().removeAllRanges();
    }
  });

});
