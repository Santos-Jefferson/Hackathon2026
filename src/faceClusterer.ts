// faceClusterer: online (single-pass) cosine clustering to group "same person"
// faces as embeddings stream in. No training, no second pass — each embedding
// is compared against existing cluster centroids and either joins the best
// match or starts a new cluster.
//
// Embeddings are expected to be L2-normalized (see faceEmbedder.l2normalize),
// so cosine similarity is just a dot product.

export interface Cluster {
  id: number;
  /** L2-normalized mean of the cluster's embeddings. */
  centroid: Float32Array;
  /** Unnormalized running sum, kept for an exact incremental mean. */
  sum: Float32Array;
  count: number;
}

export interface AssignResult {
  clusterId: number;
  isNew: boolean;
  similarity: number;
}

function dot(a: Float32Array, b: Float32Array): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

function normalized(v: Float32Array): Float32Array {
  let sum = 0;
  for (let i = 0; i < v.length; i++) sum += v[i] * v[i];
  const norm = Math.sqrt(sum) || 1;
  const out = new Float32Array(v.length);
  for (let i = 0; i < v.length; i++) out[i] = v[i] / norm;
  return out;
}

export class FaceClusterer {
  private clusters: Cluster[] = [];
  private nextId = 0;

  /**
   * @param threshold Cosine similarity above which a face joins an existing
   *   cluster. ~0.6 is a reasonable starting point for FaceNet embeddings;
   *   raise it to split more aggressively, lower it to merge more.
   */
  constructor(public readonly threshold: number = 0.6) {}

  /** Assign an embedding to the best-matching cluster, or create a new one. */
  add(embedding: Float32Array): AssignResult {
    let best: Cluster | null = null;
    let bestSim = -Infinity;

    for (const c of this.clusters) {
      const sim = dot(c.centroid, embedding);
      if (sim > bestSim) {
        bestSim = sim;
        best = c;
      }
    }

    if (best && bestSim >= this.threshold) {
      for (let i = 0; i < best.sum.length; i++) best.sum[i] += embedding[i];
      best.count += 1;
      best.centroid = normalized(best.sum);
      return { clusterId: best.id, isNew: false, similarity: bestSim };
    }

    const cluster: Cluster = {
      id: this.nextId++,
      centroid: normalized(embedding),
      sum: Float32Array.from(embedding),
      count: 1,
    };
    this.clusters.push(cluster);
    return { clusterId: cluster.id, isNew: true, similarity: bestSim };
  }

  /** Clusters sorted largest-first (most photographed person on top). */
  getClusters(): Cluster[] {
    return [...this.clusters].sort((a, b) => b.count - a.count);
  }

  reset(): void {
    this.clusters = [];
    this.nextId = 0;
  }
}
