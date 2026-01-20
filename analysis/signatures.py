import numpy as np

def extract_signatures(sol, mapping_func):
    """Extracts theta, delta, and w1 signatures from integrated solution."""
    u_vals = sol.y[0]
    v_vals = sol.y[1]
    t_vals = sol.t
    
    # Delta: Distance to seam
    delta_vals = np.abs(v_vals)
    
    # Theta: Unwrapped phase angle
    # Re-calculate dv/dt and du/dt at each point (or use flow_field)
    from core.flow import flow_field
    drift_type = 'sinusoidal' if sol.t_events is None or len(sol.t_events) == 0 else 'constant' 
    # In practice, we should pass drift_type in. For now, assume common.
    # A cleaner way is to recompute from sol.y if needed, but we can't easily without drift_type.
    # Let's assume we pass drift_type to this function or it's known.
    
    # Frame Tracking and 3D Coords
    coords_3d = []
    frames = []
    for u, v in zip(u_vals, v_vals):
        pos, ru, rv = mapping_func(u, v)
        ru_n = ru / np.linalg.norm(ru)
        rv_n = rv / np.linalg.norm(rv)
        normal = np.cross(ru, rv)
        normal_n = normal / np.linalg.norm(normal)
        coords_3d.append(pos)
        frames.append((ru_n, rv_n, normal_n))
    
    coords_3d = np.array(coords_3d).T
    
    # Proper w1 detection via Normal Dot Products
    w1_vals = compute_w1_from_normals(frames)
    
    # Final cleanup of theta (requires u_dot, v_dot)
    # For now, we will return placeholders for theta until refactored main provides u_dot.
    return {
        't': t_vals,
        'u_vals': u_vals,
        'v_vals': v_vals,
        'delta': delta_vals,
        'w1': w1_vals,
        'coords_3d': coords_3d,
        'frames': frames
    }

def compute_w1_from_normals(frames):
    """Track orientation parity via dot product of normal vectors."""
    # We detect when the normal vector flips direction relative to the start.
    # On a Möbius strip, the normal flips relative to the surface after 2pi.
    # But wait, the standard embed normal ALWAYS points in a consistent 3D direction
    # UNLESS we track it relative to the local frame.
    
    # Rigorous method: Track dot(n(t), n(0))
    # However, for the Möbius strip embedding, the normal n(u) = -n(u+2pi).
    # n(0) = [0, 0, -1] and n(2pi) = [0, 0, 1] approximately.
    
    n0 = frames[0][2]
    w1_vals = []
    for f in frames:
        n = f[2]
        # On a Möbius strip, the normal flips every odd loop.
        # We can use the projection onto the initial normal.
        if np.dot(n0, n) < 0:
            w1_vals.append(1)
        else:
            w1_vals.append(0)
    return np.array(w1_vals)
