export interface FallbackLesson {
  text: string;
  teachingNotes: string[];
  boardCode: string;
  expression: "happy" | "explaining" | "thoughtful" | "excited";
}

export const FALLBACK_LESSONS: Record<string, FallbackLesson> = {
  react: {
    text: "Let's explore modern web development with a focus on React's state model. In React, functional components manage internal state using hooks. When a state variable updates via its setter function, React schedules a re-render to update the Virtual DOM, then performs reconciliation to merge changes optimized for the actual browser DOM. Hooks like useState allow us to carry persistent variables, while useEffect lets us synchronize cleanly with outside APIs. In our blackboard example, we've outlined a standard interactive counter system. Let's look at how events trigger continuous loop updates!",
    teachingNotes: [
      "Declarative UI rendering triggers on state mutation.",
      "Virtual DOM reconciliation computes optimal DOM patches.",
      "Keep useEffect dependencies clean to prevent infinite loops."
    ],
    boardCode: `import React, { useState, useEffect } from "react";\n\nexport default function InteractiveCounter() {\n  const [count, setCount] = useState(0);\n\n  // Synchronize document title with State\n  useEffect(() => {\n    document.title = \`Clicked: \${count} times\`;\n    return () => console.log("Memory Clean-up.");\n  }, [count]);\n\n  return (\n    <div className="p-4 border border-teal-800 rounded-xl bg-slate-900">\n      <p className="font-mono text-emerald-400">Ticks: {count}</p>\n      <button \n        onClick={() => setCount(prev => prev + 1)}\n        className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-1.5 px-3 rounded-lg mt-2"\n      >\n        Increment Count\n      </button>\n    </div>\n  );\n}`,
    expression: "explaining"
  },
  sorting: {
    text: "Let's review recursive sorting algorithms, with a special focus on the Quicksort technique, which uses a divide-and-conquer strategy. First, we select an element inside the array to act as a pivot point. Then, we partition the remaining items into two independent lists: those smaller than the pivot, and those larger than or equal to the pivot. By recursively applying this same procedure to each sub-array, the lists naturally sort themselves. This yields an average-case time complexity of O(n log n). On the whiteboard, we've detailed the full implementation. Notice how selecting a pivot intelligently prevents worst-case scenarios!",
    teachingNotes: [
      "Divide-and-conquer partitions elements around a pivot pivot.",
      "Average-case comparisons scale efficiently at O(n log n).",
      "Worst-case performance is O(n^2), averted via random selection."
    ],
    boardCode: `def quicksort(arr):\n    if len(arr) <= 1:\n        return arr\n    \n    # Select median element as pivot\n    pivot = arr[len(arr) // 2]\n    left = [x for x in arr if x < pivot]\n    middle = [x for x in arr if x == pivot]\n    right = [x for x in arr if x > pivot]\n    \n    # Recursively sort partitions\n    return quicksort(left) + middle + quicksort(right)\n\n# Test Run:\nexample = [12, 4, 5, 6, 7, 3, 1, 15]\nprint("Sorted result:", quicksort(example))\n# Output: [1, 3, 4, 5, 6, 7, 12, 15]`,
    expression: "explaining"
  },
  math: {
    text: "Let's turn our attention to Euler's formula, which bridges real numbers and complex exponentials in one of the most stunning relationships in mathematical history. By analyzing the Taylor expansions for e raised to the power of i x, cosine x, and i sine x, we witness how the alternating coefficients of the real and imaginary parts match perfectly. Setting x to pi results in Euler's custom Identity—connecting five of the most fundamental constants in a single equation. Look at the board to see how rotational motion around the unit circle aligns with complex exponents!",
    teachingNotes: [
      "Complex exponents translate directly to rotation on the complex plane.",
      "Taylor series of exponential splits cleanly into cosine and sine.",
      "Integrates five primary constants: e, i, pi, 1, and 0 in one line."
    ],
    boardCode: `Euler's Circular Formula:\ne^(i * theta) = cos(theta) + i*sin(theta)\n\nSubstitute theta = pi:\ne^(i * pi) = cos(pi) + i*sin(pi)\ne^(i * pi) = -1 + i*(0)\n\nEuler's Identity Result:\ne^(i * pi) + 1 = 0 \n\nDerivation Proof via Taylor Series Expansion:\ne^z = 1 + z + z^2/2! + z^3/3! + z^4/4! + ...\nSubstitute z = i * x:\ne^(ix) = (1 - x^2/2! + x^4/4! - ...) + i*(x - x^3/3! + x^5/5! - ...)\n      = cos(x) + i*sin(x)`,
    expression: "thoughtful"
  },
  ai: {
    text: "Today we will break down deep neural networks and self-attention layers in Transformers, which have revolutionized artificial intelligence. A neural network consists of interconnected nodes arranged in dense layers. During training, inputs propagate forward to yield predictions. We compute loss comparing output to reality, then use backpropagation to calculate error gradients with respect to each weight. In modern Transformers, the self-attention layer allows the model to compute custom query, key, and value vectors for every word, letting words attend to context dynamically. Let's look at the mathematical formulations on the blackboard!",
    teachingNotes: [
      "Gradient descent updates network weights via chain rule backpropagation.",
      "Self-attention computes attention weight dynamically over sequence data.",
      "Softmax maps query-key products to probability distributions."
    ],
    boardCode: `FORWARD STEP:\nz = W * x + b\na = activation_function(z)\n\nBACKPROPAGATION GRADIENT:\ndC/dW = dC/da * da/dz * dz/dW\n\nATTENTION EQUATION:\nAttention(Q, K, V) = softmax( (Q * K^T) / sqrt(d_k) ) * V\n\nwhere:\n- Q: Queries matrix\n- K: Keys matrix\n- V: Values matrix\n- d_k: Dimension of the key vector`,
    expression: "excited"
  }
};

export function getOfflineFallbackResponse(topic: string): FallbackLesson {
  const norm = topic.toLowerCase();
  const capTopic = topic.charAt(0).toUpperCase() + topic.slice(1);

  if (/\b(react|hook|state|effect|js|javascript|html|css|flexbox|web|frontend)\b/i.test(norm)) {
    return FALLBACK_LESSONS.react;
  }

  if (/\b(sort|quicksort|binary|search|python|code|programming|algorithm|tree)\b/i.test(norm)) {
    return FALLBACK_LESSONS.sorting;
  }

  if (/\b(euler|formula|equation|math|science|calculus|derivative|integral|physics|chemistry|algebra|proof)\b/i.test(norm)) {
    return FALLBACK_LESSONS.math;
  }

  if (/\b(ai|artificial|intelligence|machine|learning|neural|deep|llm|gpt|transformer|gemini)\b/i.test(norm)) {
    return FALLBACK_LESSONS.ai;
  }

  return {
    text: `Let's explore the foundational concepts of **${capTopic}**. Historically, understanding this domain requires breaking down its primary mechanisms step-by-step. First, we establish key definitions and initial criteria setups. Next, we look at how these elements interact systematically under real-world conditions. Finally, we can coordinate these theories into practical, deployable systems. I have laid out the complete structural roadmap on the blackboard so we can trace each point logically!`,
    teachingNotes: [
      `Establish foundational definitions for ${capTopic}.`,
      "Analyze systemic structural parameters and operations.",
      "Execute practical steps to avoid common deployment pitfalls."
    ],
    boardCode: `🚀 LECTURE CURRICULUM: ${topic.toUpperCase()}\n═══════════════════════════════════════════════════\n\nSection 1: Foundations & Core Axioms\n  ├─ Terminology guidelines and initial setup\n  ├─ Main mechanical functions and dependencies\n  └─ Historical context & why these models emerged\n\nSection 2: Interactive Structural Flow\n  ├─ Trace state mutability & continuous loop logs\n  ├─ Core formulas and data dependencies\n  └─ Edge cases to watch for during implementation`,
    expression: "happy"
  };
}

export function getOfflineDoubtResponse(doubt: string, topic: string, teacherName: string, gender: string) {
  const norm = doubt.toLowerCase();
  const toneWord = gender === "female" ? "I am glad to make this clear!" : "Verify this process carefully.";

  if (norm.includes("usestate") || norm.includes("hook") || norm.includes("react")) {
    return {
      text: `Ah, that is an excellent question! In React, useState returns a state variable and an asynchronous setter function. When called, it alerts React of a change so React can trigger a new render. This is how the view stays in sync! ${toneWord}`,
      expression: "explaining"
    };
  }

  if (norm.includes("why") || norm.includes("how") || norm.includes("complexity") || norm.includes("time")) {
    return {
      text: `We look at this precisely because it defines the performance characteristics of our model. Under heavy workloads, tracking these mechanical limits saves us compute costs and stops system crashes. ${toneWord}`,
      expression: "thoughtful"
    };
  }

  return {
    text: `Your question "${doubt}" targets a critical aspect of our lesson on ${topic}! On the chalkboard, notice how this parameter maps to our core formulas. We isolate it this way to ensure clean execution and prevent logical bugs. ${toneWord}`,
    expression: "explaining"
  };
}
