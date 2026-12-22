//backend/src/services/k8sServices.ts
import * as k8s from "@kubernetes/client-node";

const kc = new k8s.KubeConfig();
kc.loadFromCluster();

export const k8sApi = kc.makeApiClient(k8s.CoreV1Api);

export async function ensureUserMkDocsPod(username: string) {
  const podName = `mkdocs-user-${username}`;

  try {
    await k8sApi.readNamespacedPod({
      name: podName,
      namespace: "default",
    });
    return; // pod already exists
  } catch {
    // continue to creation
  }

  await k8sApi.createNamespacedPod({
    namespace: "default",
    body: {
      metadata: {
        name: podName,
        labels: {
          app: "mkdocs-user",
          user: username,
        },
      },
      spec: {
        containers: [
          {
            name: "mkdocs",
            image: "squidfunk/mkdocs-material:latest",
            workingDir: `/workspace/users/${username}`,
            command: ["/bin/sh", "-c"],
            args: [`
              set -e
              pip install -e .
              exec mkdocs serve -a 0.0.0.0:8000 --livereload
            `],
            ports: [{ containerPort: 8000 }],
            volumeMounts: [
              {
                name: "workspace",
                mountPath: "/workspace",
              },
            ],
          },
        ],
        volumes: [
          {
            name: "workspace",
            persistentVolumeClaim: {
              claimName: "workspace-pvc",
            },
          },
        ],
      },
    },
  });
}


export async function ensureUserMkDocsService(username: string) {
  const name = `mkdocs-user-${username}`;

  try {
    await k8sApi.readNamespacedService({
        name, 
        namespace: "default"
    });
    return;
  } catch {}

  await k8sApi.createNamespacedService({
    namespace: "default",
    body: {
        metadata: {
        name,
        },
        spec: {
        selector: {
            user: username,
        },
        ports: [
            {
            port: 8000,
            targetPort: 8000,
            },
        ],
        },
      },
  });
}

export async function deleteUserMkDocs(username: string) {
  const name = `mkdocs-user-${username}`;

  await k8sApi.deleteNamespacedPod({
    name,
    namespace: "default",
  }).catch(() => {});

  await k8sApi.deleteNamespacedService({
    name,
    namespace: "default",
  }).catch(() => {});
}
