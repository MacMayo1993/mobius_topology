import numpy as np
import matplotlib.pyplot as plt

def plot_topological_results(results, mapping_func, title_prefix="Möbius", save_path=None):
    fig = plt.figure(figsize=(15, 12))
    
    # 3D Trajectory & Manifold Surface
    ax1 = fig.add_subplot(2, 2, 1, projection='3d')
    coords = results['coords_3d']
    
    # Plot Manifold Surface for context
    u_surf = np.linspace(0, 4*np.pi, 50)
    v_surf = np.linspace(-1, 1, 10)
    U, V = np.meshgrid(u_surf, v_surf)
    X, Y, Z = np.zeros_like(U), np.zeros_like(U), np.zeros_like(U)
    for i in range(len(u_surf)):
        for j in range(len(v_surf)):
            pos, _, _ = mapping_func(u_surf[i], v_surf[j])
            X[j, i], Y[j, i], Z[j, i] = pos
    
    ax1.plot_surface(X, Y, Z, alpha=0.1, color='cyan', label='Manifold Surface')
    
    # Central Seam (v=0 line)
    seam_u = np.linspace(0, 2*np.pi, 100)
    seam_coords = np.array([mapping_func(u, 0.0)[0] for u in seam_u]).T
    ax1.plot(seam_coords[0], seam_coords[1], seam_coords[2], 'k--', alpha=0.5, label='Central Seam (v=0)')
    
    # Trajectory
    ax1.plot(coords[0], coords[1], coords[2], color='red', lw=2, label='Particle Trajectory')
    
    # Plot frames
    num_frames = 15
    indices = np.linspace(0, len(results['t']) - 1, num_frames, dtype=int)
    frames = results['frames']
    
    # Add dummy quivers for legend
    ax1.quiver([], [], [], [], [], [], color='blue', label='Tangent Vector (ru)')
    ax1.quiver([], [], [], [], [], [], color='green', label='Transverse Vector (rv)')
    ax1.quiver([], [], [], [], [], [], color='magenta', label='Normal Vector (n)')
    
    for i in indices:
        pos = coords[:, i]
        ru, rv, normal = frames[i]
        ax1.quiver(pos[0], pos[1], pos[2], ru[0], ru[1], ru[2], color='blue', length=0.1, normalize=True, alpha=0.4)
        ax1.quiver(pos[0], pos[1], pos[2], rv[0], rv[1], rv[2], color='green', length=0.1, normalize=True, alpha=0.4)
        ax1.quiver(pos[0], pos[1], pos[2], normal[0], normal[1], normal[2], color='magenta', length=0.2, normalize=True)

    ax1.set_title(f"{title_prefix} 3D Embedding\n(Trajectory & Frame Transport)")
    ax1.set_xlabel('Global X')
    ax1.set_ylabel('Global Y')
    ax1.set_zlabel('Global Z')
    ax1.legend(loc='upper right', fontsize='small')
    
    # Delta Plot
    ax2 = fig.add_subplot(2, 2, 3)
    ax2.plot(results['t'] / np.pi, results['delta'], color='blue', lw=2)
    ax2.fill_between(results['t'] / np.pi, results['delta'], alpha=0.2)
    ax2.set_title(r"$\delta(t)$ : Drift distance from central seam")
    ax2.set_xlabel(r"Time ($\pi$ units of u traversal)")
    ax2.set_ylabel("Transverse coordinate |v|")
    ax2.grid(True, linestyle='--', alpha=0.5)
    
    # W1 Plot
    ax3 = fig.add_subplot(2, 2, 4)
    ax3.step(results['t'] / np.pi, results['w1'], where='post', color='orange', lw=2.5)
    ax3.fill_between(results['t'] / np.pi, results['w1'], step='post', alpha=0.1, color='orange')
    ax3.set_title(r"$w_1(t)$ : Orientation Parity Detector")
    ax3.set_xlabel(r"Time ($\pi$ units)")
    ax3.set_ylabel("Parity Bit (0=Original, 1=Flipped)")
    ax3.set_yticks([0, 1])
    ax3.set_ylim(-0.1, 1.1)
    ax3.grid(True, linestyle='--', alpha=0.5)
    
    plt.tight_layout()
    if save_path:
        plt.savefig(save_path, dpi=150)
        print(f"Enhanced plot saved to {save_path}")
    else:
        plt.show()
