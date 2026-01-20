import numpy as np
import matplotlib.pyplot as plt

def plot_topological_results_3d(results, title="3D Flow Topology", save_path=None):
    fig = plt.figure(figsize=(12, 12))
    ax = fig.add_subplot(111, projection='3d')
    
    pos = results['positions']
    ax.plot(pos[:, 0], pos[:, 1], pos[:, 2], color='red', lw=2, alpha=0.8, label='Particle Trajectory')
    
    # Plot frames
    num_frames = 20
    indices = np.linspace(0, len(results['t']) - 1, num_frames, dtype=int)
    frames = results['frames']
    
    # Add dummy quivers for legend
    ax.quiver([], [], [], [], [], [], color='blue', label='Tangent (T)')
    ax.quiver([], [], [], [], [], [], color='magenta', label='Normal (N)')
    ax.quiver([], [], [], [], [], [], color='green', label='Binormal (B)')
    
    for i in indices:
        p = pos[i]
        T, N, B = frames[i]
        
        # Tangent: Blue
        ax.quiver(p[0], p[1], p[2], T[0], T[1], T[2], color='blue', length=0.15, normalize=True, alpha=0.4)
        # Normal: Magenta
        ax.quiver(p[0], p[1], p[2], N[0], N[1], N[2], color='magenta', length=0.2, normalize=True)
        # Binormal: Green
        ax.quiver(p[0], p[1], p[2], B[0], B[1], B[2], color='green', length=0.15, normalize=True, alpha=0.4)

    ax.set_title(f"{title}\n(Red=Path, Magenta=Parity-sensitive Normal)")
    ax.set_xlabel('X Dimension')
    ax.set_ylabel('Y Dimension')
    ax.set_zlabel('Z Dimension')
    ax.legend(loc='upper right')
    
    # Scale axes equally
    max_range = np.array([pos[:,0].max()-pos[:,0].min(), pos[:,1].max()-pos[:,1].min(), pos[:,2].max()-pos[:,2].min()]).max() / 2.0
    mid_x = (pos[:,0].max()+pos[:,0].min()) * 0.5
    mid_y = (pos[:,1].max()+pos[:,1].min()) * 0.5
    mid_z = (pos[:,2].max()+pos[:,2].min()) * 0.5
    ax.set_xlim(mid_x - max_range, mid_x + max_range)
    ax.set_ylim(mid_y - max_range, mid_y + max_range)
    ax.set_zlim(mid_z - max_range, mid_z + max_range)

    if save_path:
        plt.savefig(save_path, dpi=120)
        print(f"Enhanced 3D Plot saved to {save_path}")
    else:
        plt.show()

def plot_signatures_3d(results, save_path=None):
    fig, ax = plt.subplots(figsize=(10, 4))
    ax.step(results['t'], results['w1'], where='post', color='orange', lw=2)
    ax.set_title("Orientation Parity w1 in 3D Flow")
    ax.set_xlabel("Time")
    ax.set_ylabel("Parity")
    ax.set_ylim(-0.1, 1.1)
    ax.grid(True, linestyle='--', alpha=0.7)
    
    if save_path:
        plt.savefig(save_path)
        print(f"Signatures Plot saved to {save_path}")
    else:
        plt.show()
