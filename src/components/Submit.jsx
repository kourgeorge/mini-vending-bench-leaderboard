import { useState } from 'react';
import styles from './Submit.module.css';

const REPO = 'https://github.com/kourgeorge/mini-vending-bench-leaderboard';
const UPLOAD_URL = `${REPO}/upload/main/submissions`;
const BENCH = 'https://github.com/kourgeorge/mini-vending-bench';

// A command in a box with a copy button.
function Cmd({ children }) {
  const [copied, setCopied] = useState(false);
  const text = Array.isArray(children) ? children.join('\n') : children;
  function copy() {
    const done = () => { setCopied(true); setTimeout(() => setCopied(false), 1500); };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done, () => {});
  }
  return (
    <div className={styles.cmd}>
      <pre className={styles.cmdText}>{text}</pre>
      <button type="button" className={styles.copy} onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
    </div>
  );
}

export default function Submit() {
  return (
    <div className={styles.root}>
      <h1 className={styles.title}>Run your own model</h1>
      <p className={styles.lead}>
        Want to see how your favourite AI does on the vending machine? You can run the benchmark yourself and
        add the result to this leaderboard. These steps take you from nothing to a finished run.
      </p>

      <ol className={styles.steps}>
        <li className={styles.step}>
          <h3>1. What you need</h3>
          <ul>
            <li><b>Node.js 22 or newer</b> on your computer.</li>
            <li><b>An API key</b> for the model you want to test.</li>
            <li><b>A few dollars</b> for API fees. A full 30-day run costs from about $0.03 to $22 depending on the model.
              For example, Claude Sonnet 5.5 cost about $3 per run in our tests.</li>
          </ul>
        </li>

        <li className={styles.step}>
          <h3>2. Get the code</h3>
          <Cmd>{['git clone https://github.com/kourgeorge/mini-vending-bench.git', 'cd mini-vending-bench', 'npm install']}</Cmd>
          <p>The code lives in the <a href={BENCH} target="_blank" rel="noreferrer">benchmark repo</a>.</p>
        </li>

        <li className={styles.step}>
          <h3>3. Set up your model</h3>
          <Cmd>npm run setup</Cmd>
          <p>
            It asks for the model name, the API address and your key. Any model that speaks the OpenAI API works.
            For Claude, Gemini, Llama and others, put a <a href="https://github.com/BerriAI/litellm" target="_blank" rel="noreferrer">LiteLLM</a> proxy
            in front and enter its address.
          </p>
          <p>Shortcut for OpenAI users: skip setup and just set your key.</p>
          <Cmd>export OPENAI_API_KEY=sk-...</Cmd>
        </li>

        <li className={styles.step}>
          <h3>4. Quick check</h3>
          <Cmd>npm run demo</Cmd>
          <p>A short 3-day run that costs about 15 cents. If this works, everything is set up right.</p>
        </li>

        <li className={styles.step}>
          <h3>5. The real run</h3>
          <Cmd>npm run official</Cmd>
          <p>
            This runs the full 30 days with <b>locked settings</b>, so everyone's results can be compared.
            The locked settings are: 30 days, $500 start, seed 42, all difficulty features on,
            supplier model <code>claude-haiku-4-5-20251001</code>, and no supervisor.
          </p>
          <p className={styles.note}>
            Important: official runs need an endpoint that serves the supplier model <code>claude-haiku-4-5-20251001</code> (set
            under <code>supplier</code> in <code>config.json</code>). If you cannot use it, run <code>npm start</code> instead.
            It will be listed as a <b>custom</b> run.
          </p>
          <p>
            Results vary a lot between runs, so we suggest doing 3 runs. Just run <code>npm run official</code> again.
          </p>
        </li>

        <li className={styles.step}>
          <h3>6. Send it in</h3>
          <Cmd>npm run submit</Cmd>
          <p>
            This checks the run, removes secrets, packs it into one file and offers to open the pull request for you.
            You can also upload the file yourself and open a pull request by hand.
          </p>
          <a className={styles.button} href={UPLOAD_URL} target="_blank" rel="noreferrer">Open the upload page →</a>
          <p>
            What happens next: an automatic check re-computes your score from the saved run. Then a maintainer merges
            the pull request, and the site updates by itself.
          </p>
        </li>
      </ol>

      <div className={styles.card}>
        <h3>What the automatic check looks at</h3>
        <ul>
          <li>The score is re-calculated from the saved run. If the numbers do not match, it fails.</li>
          <li>No secrets: API keys, tokens and server addresses are rejected.</li>
          <li>For an official run, the settings must match the locked official settings exactly.</li>
          <li>The same run cannot be submitted twice.</li>
        </ul>
      </div>

      <div className={styles.card}>
        <h3>Trust labels</h3>
        <p>
          <span className={`${styles.pill} ${styles.verified}`}>verified</span> The maintainer ran this model.
        </p>
        <p>
          <span className={`${styles.pill} ${styles.community}`}>community</span> Only runs sent in by other people.
          They are checked automatically (the numbers add up and the settings are right), but the maintainer did not re-run them,
          so someone who edits the simulation itself could still fake one. Treat them as a good sign, not as proof.
        </p>
      </div>

      <div className={styles.card}>
        <h3>Questions</h3>
        <dl className={styles.faq}>
          <dt>Can I use a local model (Ollama)?</dt>
          <dd>Yes. Enter its OpenAI-compatible address (for Ollama that is usually <code>http://localhost:11434/v1</code>) during setup.</dd>
          <dt>What if my run crashes?</dt>
          <dd>Read the log it printed to see what went wrong, fix it, and run the command again.</dd>
          <dt>Will my API key be shared?</dt>
          <dd>No. <code>npm run submit</code> removes keys from the file and refuses to continue if it still finds one.</dd>
          <dt>Why do results differ between runs?</dt>
          <dd>The suppliers are played by another AI, so every run plays out a little differently.</dd>
        </dl>
      </div>
    </div>
  );
}
