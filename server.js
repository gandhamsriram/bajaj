const express = require('express');
const cors = require('cors');

const app = express();

// Enable CORS for frontend integration
app.use(cors());
app.use(express.json());

app.post('/bfhl', (req, res) => {
  try {
    const { data } = req.body;
    
    if (!data || !Array.isArray(data)) {
      return res.status(400).json({ error: "Invalid input. Expected JSON with 'data' array." });
    }

    const invalid_entries = [];
    const duplicate_edges = [];
    const valid_edges = [];
    const seen_edges = new Set();

    // 1. Validation and categorization
    data.forEach(item => {
      if (typeof item !== 'string' || !/^[A-Z]->[A-Z]$/.test(item)) {
        invalid_entries.push(item);
      } else {
        if (seen_edges.has(item)) {
          duplicate_edges.push(item);
        } else {
          seen_edges.add(item);
          valid_edges.push(item);
        }
      }
    });

    const parent_of = {};
    const children_of = {};
    const nodes = new Set();

    // 2. Graph construction (First parent wins rule)
    valid_edges.forEach(edge => {
      const [u, v] = edge.split('->');
      nodes.add(u);
      nodes.add(v);
      
      // If a node already has a parent, ignore subsequent parents
      if (!parent_of[v]) {
        parent_of[v] = u;
        if (!children_of[u]) children_of[u] = [];
        children_of[u].push(v);
      }
    });

    // 3. Identify roots (nodes with no parents)
    const roots = [];
    for (const node of nodes) {
      if (!parent_of[node]) roots.push(node);
    }
    // Sort alphabetically for deterministic ordering
    roots.sort();

    const visited = new Set();
    const hierarchies = [];
    let total_trees = 0;
    let total_cycles = 0;
    let max_depth = 0;
    let largest_tree_root = null;

    // Recursive tree builder and depth calculator
    function getDepthAndTree(node) {
      visited.add(node);
      const tree = {};
      let maxChildDepth = 0;
      
      if (children_of[node]) {
        for (const child of children_of[node]) {
          if (!visited.has(child)) {
            const childRes = getDepthAndTree(child);
            tree[child] = childRes.tree;
            maxChildDepth = Math.max(maxChildDepth, childRes.depth);
          }
        }
      }
      return { tree, depth: 1 + maxChildDepth };
    }

    // 4. Process all valid trees
    for (const root of roots) {
      const { tree, depth } = getDepthAndTree(root);
      hierarchies.push({
        root,
        tree,
        depth,
        has_cycle: false
      });
      total_trees++;
      
      if (depth > max_depth) {
        max_depth = depth;
        largest_tree_root = root;
      }
    }

    // 5. Process remaining unvisited nodes (Cycles)
    while (visited.size < nodes.size) {
      // Find lexicographically smallest unvisited node
      let smallest = null;
      for (const node of nodes) {
        if (!visited.has(node)) {
          if (smallest === null || node < smallest) smallest = node;
        }
      }

      // Mark entire cycle component as visited via DFS
      const stack = [smallest];
      while (stack.length > 0) {
        const node = stack.pop();
        if (!visited.has(node)) {
          visited.add(node);
          if (children_of[node]) {
            for (const child of children_of[node]) {
              stack.push(child);
            }
          }
        }
      }

      // Add cycle metadata without depth
      hierarchies.push({
        root: smallest,
        tree: {},
        has_cycle: true
      });
      total_cycles++;
    }

    // 6. Build final response
    const response = {
      user_id: "sriramgandham_19082005",
      email_id: "sriram_gandham@srmap.edu.in",
      college_roll_number: "AP23110010196",
      hierarchies,
      invalid_entries,
      duplicate_edges,
      summary: {
        total_trees,
        total_cycles,
        largest_tree_root: largest_tree_root || ""
      }
    };

    res.json(response);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Backend running on port ${PORT}`));
