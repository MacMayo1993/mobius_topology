import plotly.graph_objects as go
import numpy as np
import os

def create_interactive_plot(results, mapping_func=None, title="SeamAware Interactive Explorer", save_path=None, limit_frames_to_loop=False):
    """
    Creates a standalone HTML interactive 3D plot using Plotly.
    """
    fig = go.Figure()

    # 1. Trajectory with Color Gradient (Time-based)
    coords = results['coords_3d'] if 'coords_3d' in results else results['positions'].T
    t_vals = results['t']
    
    fig.add_trace(go.Scatter3d(
        x=coords[0], y=coords[1], z=coords[2],
        mode='lines',
        line=dict(
            color=t_vals, # Color by time
            colorscale='Turbo',
            width=5,
            colorbar=dict(title="Time (t)", thickness=15)
        ),
        name='Particle Trajectory'
    ))

    # 2. Surface
    if mapping_func:
        u_limit = 2*np.pi if limit_frames_to_loop else 4*np.pi
        u_surf = np.linspace(0, u_limit, 60)
        v_surf = np.linspace(-1, 1, 15)
        # ... (rest of surface logic)
        U, V = np.meshgrid(u_surf, v_surf)
        X, Y, Z = np.zeros_like(U), np.zeros_like(U), np.zeros_like(U)
        for i in range(len(u_surf)):
            for j in range(len(v_surf)):
                pos, _, _ = mapping_func(u_surf[i], v_surf[j])
                X[j, i], Y[j, i], Z[j, i] = pos
        fig.add_trace(go.Surface(x=X, y=Y, z=Z, opacity=0.15, colorscale='Greys', showscale=False, hoverinfo='skip'))

    # 3. Frame Vectors (Optimized Sampling)
    num_frames = 15
    if limit_frames_to_loop:
        # Only sample from the first 2*pi
        indices = np.where(t_vals <= 2*np.pi)[0]
        step = max(1, len(indices) // num_frames)
        indices = indices[::step]
    else:
        indices = np.linspace(0, len(t_vals) - 1, num_frames, dtype=int)
        
    frames = results['frames']
    
    for i in indices:
        p = coords[:, i]
        _, _, normal = frames[i]
        
        fig.add_trace(go.Scatter3d(
            x=[p[0], p[0] + normal[0]*0.2],
            y=[p[1], p[1] + normal[1]*0.2],
            z=[p[2], p[2] + normal[2]*0.2],
            mode='lines',
            line=dict(color='magenta', width=6),
            name='Topological Probe (N)',
            showlegend=bool(i == indices[0]),
            hovertext=f"Time: {t_vals[i]:.2f}s"
        ))

    fig.update_layout(
        title=f"<b>{title}</b><br><sup>Magenta vectors track orientation parity along the path</sup>",
        scene=dict(
            xaxis_title='Global X', yaxis_title='Global Y', zaxis_title='Global Z',
            aspectmode='data',
            camera=dict(eye=dict(x=1.5, y=1.5, z=0.8))
        ),
        template="plotly_dark"
    )

    if save_path:
        fig.write_html(save_path)
    
    return fig

def create_animated_simulation(results, mapping_func=None, title="SeamAware Particle Animation", save_path=None):
    """
    Creates a high-performance interactive animation where the manifold and path
    'grow' behind the particle.
    """
    coords = results['coords_3d'] if 'coords_3d' in results else results['positions'].T
    t_vals = results['t']
    frames_data = results['frames']
    
    # Check if we have (u, v) for ribbon growth
    has_uv = ('u_vals' in results and 'v_vals' in results and mapping_func is not None)
    
    n_total = len(t_vals)
    n_samples = 80
    step = max(1, n_total // n_samples)
    idx = np.arange(0, n_total, step)
    if idx[-1] != n_total - 1:
        idx = np.append(idx, n_total - 1)

    fig = go.Figure()

    # TRACE 0: The Growing Manifold/Ribbon
    if has_uv:
        # Initial tiny ribbon
        fig.add_trace(go.Surface(
            x=[[0,0],[0,0]], y=[[0,0],[0,0]], z=[[0,0],[0,0]],
            opacity=0.4, colorscale='Blues', showscale=False, name='Growing Manifold'
        ))
    else:
        # Line trail for 3D flows
        fig.add_trace(go.Scatter3d(
            x=[coords[0, 0]], y=[coords[1, 0]], z=[coords[2, 0]],
            mode='lines', line=dict(color='cyan', width=4), name='Trail'
        ))

    # TRACE 1: The Active Particle (Red Sphere)
    fig.add_trace(go.Scatter3d(
        x=[coords[0, 0]], y=[coords[1, 0]], z=[coords[2, 0]],
        mode='markers',
        marker=dict(size=14, color='red', symbol='circle', line=dict(color='white', width=2)),
        name='Particle'
    ))

    # TRACE 2: The Topological Probe (Magenta Line + Head)
    n0 = frames_data[0][2]
    fig.add_trace(go.Scatter3d(
        x=[coords[0, 0], coords[0, 0] + n0[0]*0.3],
        y=[coords[1, 0], coords[1, 0] + n0[1]*0.3],
        z=[coords[2, 0], coords[2, 0] + n0[2]*0.3],
        mode='lines+markers',
        line=dict(color='magenta', width=10),
        marker=dict(size=[0, 10], color='magenta', symbol='diamond'),
        name='Probe (Normal)'
    ))

    # 4. Animation Frames
    frames = []
    for k in idx:
        pk = coords[:, k]
        nk = frames_data[k][2]
        
        # Prepare frame data
        frame_data = []
        if has_uv:
            # Generate ribbon surface up to k
            u_sub = results['u_vals'][:k+1]
            v_sub = results['v_vals'][:k+1]
            # Create two edges for the ribbon: v-width and v+width
            width = 0.2
            xs, ys, zs = [], [], []
            for u, v in zip(u_sub[::2], v_sub[::2]): # Subsample for speed
                p1, _, _ = mapping_func(u, v - width)
                p2, _, _ = mapping_func(u, v + width)
                xs.append([p1[0], p2[0]])
                ys.append([p1[1], p2[1]])
                zs.append([p1[2], p2[2]])
            frame_data.append(go.Surface(x=xs, y=ys, z=zs))
        else:
            frame_data.append(go.Scatter3d(x=coords[0, :k+1], y=coords[1, :k+1], z=coords[2, :k+1]))
        
        frame_data.append(go.Scatter3d(x=[pk[0]], y=[pk[1]], z=[pk[2]]))
        frame_data.append(go.Scatter3d(
            x=[pk[0], pk[0] + nk[0]*0.3], 
            y=[pk[1], pk[1] + nk[1]*0.3], 
            z=[pk[2], pk[2] + nk[2]*0.3]
        ))
        
        frames.append(go.Frame(data=frame_data, name=f'f{k}', traces=[0, 1, 2]))
    
    fig.frames = frames

    fig.update_layout(
        title=f"<b>SeamAware™ Simulation</b>: {title}<br><sup>Manifold forms dynamically as the probe detects orientation</sup>",
        scene=dict(
            xaxis=dict(title='X', range=[coords[0].min()-0.5, coords[0].max()+0.5]),
            yaxis=dict(title='Y', range=[coords[1].min()-0.5, coords[1].max()+0.5]),
            zaxis=dict(title='Z', range=[coords[2].min()-0.5, coords[2].max()+0.5]),
            aspectmode='data'
        ),
        updatemenus=[dict(
            type="buttons",
            buttons=[
                dict(label="▶ Run Simulation", method="animate", args=[None, {"frame": {"duration": 50, "redraw": True}, "fromcurrent": True}]),
                dict(label="⏸ Pause", method="animate", args=[[None], {"frame": {"duration": 0, "redraw": False}, "mode": "immediate"}])
            ],
            direction="left", pad={"r": 10, "t": 10}, showactive=False, x=0.1, xanchor="right", y=0, yanchor="top"
        )],
        template="plotly_dark"
    )

    if save_path:
        fig.write_html(save_path)
    
    return fig

def create_parity_timeline(results, save_path=None):
    """Creates an interactive parity timeline."""
    import plotly.express as px
    import pandas as pd
    
    df = pd.DataFrame({
        'Time (pi)': results['t'] / np.pi,
        'Parity': results['w1']
    })
    
    fig = px.line(df, x='Time (pi)', y='Parity', 
                  title="Orientation Parity Timeline",
                  template="plotly_dark",
                  step='hv') # Step function
    
    fig.update_yaxes(tickvals=[0, 1], ticktext=["Original", "Flipped"])
    
    if save_path:
        fig.write_html(save_path)
    
    return fig
