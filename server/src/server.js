const app = require("./app");
const { env } = require("./config/env");

app.listen(env.port, () => {
  console.log(`InterVue AI server running at http://localhost:${env.port}`);
});
