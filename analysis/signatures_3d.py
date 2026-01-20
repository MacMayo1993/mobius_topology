import numpy as np

def extract_signatures_3d(sol, flow_func, args=()):
    """Extracts 3D frames and topological signatures along a trajectory."""
    positions = sol.y.T
    t_vals = sol.t
    
    velocities = np.array([flow_func(t, pos, *args) for t, pos in zip(t_vals, positions)])
    
    # Initialize Frame (Tangent, Normal, Binormal)
    frames = []
    
    # We use a simplified parallel transport or Frenet-Serret
    # Let's start with a reference frame and transport it.
    
    # Reference orientation at start
    v0 = velocities[0]
    T = v0 / np.linalg.norm(v0)
    
    # Arbitrary orthogonal vector
    if abs(T[0]) < 0.9:
        ref = np.array([1, 0, 0])
    else:
        ref = np.array([0, 1, 0])
    
    N = np.cross(T, ref)
    N /= np.linalg.norm(N)
    B = np.cross(T, N)
    
    frames.append((T, N, B))
    
    for i in range(1, len(positions)):
        T_prev, N_prev, B_prev = frames[-1]
        
        # New Tangent
        T_curr = velocities[i] / np.linalg.norm(velocities[i])
        
        # Transport frame to new tangent (simplest: minimize rotation)
        # Rotation vector R = T_prev x T_curr
        R = np.cross(T_prev, T_curr)
        sin_theta = np.linalg.norm(R)
        cos_theta = np.dot(T_prev, T_curr)
        
        if sin_theta > 1e-10:
            R_axis = R / sin_theta
            angle = np.arctan2(sin_theta, cos_theta)
            # Rodrigues rotation formula
            def rotate(v, axis, a):
                return v * np.cos(a) + np.cross(axis, v) * np.sin(a) + axis * np.dot(axis, v) * (1 - np.cos(a))
            
            N_curr = rotate(N_prev, R_axis, angle)
            B_curr = rotate(B_prev, R_axis, angle)
        else:
            N_curr = N_prev
            B_curr = B_prev
            
        # Orthonormalize again to prevent drift
        N_curr -= np.dot(N_curr, T_curr) * T_curr
        N_curr /= np.linalg.norm(N_curr)
        B_curr = np.cross(T_curr, N_curr)
        
        frames.append((T_curr, N_curr, B_curr))
        
    # w1 Tracking: Dot product of Normal relative to initial Normal
    # This works if the trajectory returns to the same neighborhood.
    N0 = frames[0][1]
    w1_vals = []
    for f in frames:
        N = f[1]
        # Dot product with n0. If it flips, w1 = 1.
        w1_vals.append(1 if np.dot(N0, N) < 0 else 0)
        
    return {
        't': t_vals,
        'positions': positions,
        'frames': frames,
        'w1': np.array(w1_vals)
    }
