import json
import numpy as np
import os

def export_results_to_json(results, filepath):
    """
    Serializes simulation results (including numpy arrays) to a JSON file.
    """
    def serialize(obj):
        if isinstance(obj, np.ndarray):
            return obj.tolist()
        if isinstance(obj, np.float32) or isinstance(obj, np.float64):
            return float(obj)
        if isinstance(obj, np.int32) or isinstance(obj, np.int64):
            return int(obj)
        raise TypeError(f"Type {type(obj)} not serializable")

    # Filter to only necessary data for visualization to keep JSON size manageable
    export_data = {
        't': results['t'],
        'coords_3d': results['coords_3d'] if 'coords_3d' in results else results['positions'].T,
        'frames': results['frames'],
        'w1': results['w1']
    }
    
    # Include UV if available (for manifold growth)
    if 'u_vals' in results:
        export_data['u_vals'] = results['u_vals']
    if 'v_vals' in results:
        export_data['v_vals'] = results['v_vals']

    with open(filepath, 'w') as f:
        json.dump(export_data, f, default=serialize)
    
    print(f"Data exported to {filepath}")
