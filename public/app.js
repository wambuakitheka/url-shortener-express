const form = document.getElementById("link-form");
const message = document.getElementById("message");
const table = document.getElementById("links");
const submit = document.getElementById("submit");

function notify(text, error = false) {
  message.textContent = text;
  message.className = error ? "error" : "";
}

function cell(row, value) {
  const td = document.createElement("td");
  td.textContent = value;
  row.append(td);
  return td;
}

async function loadLinks() {
  try {
    const response = await fetch("/api/links");

    if (!response.ok) throw new Error("Unable to load links.");

    const links = await response.json();
    table.replaceChildren();

    if (!links.length) {
      const row = table.insertRow();
      const td = cell(row, "No links created yet.");
      td.colSpan = 4;
      td.className = "muted";
    }

    for (const link of links) {
      const row = table.insertRow();
      const short = new URL(link.path, location.origin).href;

      const anchor = document.createElement("a");
      anchor.href = short;
      anchor.textContent = link.path;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";

      cell(row, "").append(anchor);

      const destination = cell(row, link.url);
      destination.className = "destination";
      destination.title = link.url;

      cell(row, link.clicks);

      const copy = document.createElement("button");
      copy.textContent = "Copy";
      copy.className = "secondary";

      copy.onclick = async () => {
        try {
          await navigator.clipboard.writeText(short);
          notify("Copied: " + short);
        } catch {
          notify("Copy this URL: " + short);
        }
      };

      cell(row, "").append(copy);
    }
  } catch (error) {
    notify(error.message, true);
  }
}

form.addEventListener("submit", async event => {
  event.preventDefault();

  submit.disabled = true;
  submit.textContent = "Creating...";

  try {
    const response = await fetch("/api/links", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: document.getElementById("url").value,
        alias: document.getElementById("alias").value,
      }),
    });

    const link = await response.json();

    if (!response.ok) {
      throw new Error(link.error || "Unable to create link.");
    }

    notify("Short URL created: " + new URL(link.path, location.origin).href);
    form.reset();
    await loadLinks();

  } catch (error) {
    notify(error.message, true);
  } finally {
    submit.disabled = false;
    submit.textContent = "Shorten URL";
  }
});

document.getElementById("refresh").onclick = loadLinks;
loadLinks();
