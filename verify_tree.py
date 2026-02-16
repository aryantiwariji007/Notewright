import requests
import json

def verify():
    try:
        response = requests.get("http://localhost:8000/api/v1/categories/tree")
        tree = response.json()
        
        found_parent = False
        for node in tree:
            if node['name'] == 'Sprint Planning':
                found_parent = True
                print(f"Found parent: {node['name']}")
                children = node.get('children', [])
                if children:
                    print("Children found:")
                    for child in children:
                        print(f"  - {child['name']}")
                else:
                    print("ERROR: Parent found but has NO children!")
                break
        
        if not found_parent:
            print("ERROR: 'Sprint Planning' parent category not found in tree!")
            
    except Exception as e:
        print(f"Connection error: {e}")

if __name__ == "__main__":
    verify()
