const badge = document.getElementById("demo-timestamp");
if (badge) {
  const time = new Date();
  badge.textContent = `Demo Data · As of ${time.toLocaleString()}`;
  badge.title = "Time this demo page was opened";
}
