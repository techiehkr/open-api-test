import { RequestConfig } from '../panel/types';

export class CodeGenerator {
  generate(request: RequestConfig, language: string): string {
    switch (language) {
      case 'javascript':
        return this.generateJavaScript(request);
      case 'python':
        return this.generatePython(request);
      case 'curl':
        return this.generateCurl(request);
      case 'go':
        return this.generateGo(request);
      case 'java':
        return this.generateJava(request);
      default:
        return this.generateJavaScript(request);
    }
  }

  private generateJavaScript(request: RequestConfig): string {
    const headers = JSON.stringify(request.headers, null, 2);
    const hasBody = request.body && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method);
    
    return `const fetch = require('node-fetch');

const url = '${request.url}';
const options = {
  method: '${request.method}',
  headers: ${headers}
};

${hasBody ? `options.body = ${JSON.stringify(request.body, null, 2)};` : ''}

fetch(url, options)
  .then(response => {
    console.log('Status:', response.status);
    console.log('Headers:', response.headers);
    return response.text();
  })
  .then(data => console.log('Response:', data))
  .catch(error => console.error('Error:', error));`;
  }

  private generatePython(request: RequestConfig): string {
    const headers = JSON.stringify(request.headers, null, 2);
    const hasBody = request.body && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method);
    
    return `import requests

url = '${request.url}'
headers = ${headers}

${hasBody ? `data = ${JSON.stringify(request.body, null, 2)}` : ''}

response = requests.${request.method.toLowerCase()}(
    url,
    headers=headers${hasBody ? ',\n    data=data' : ''}
)

print(f"Status: {response.status_code}")
print(f"Headers: {response.headers}")
print(f"Response: {response.text}")`;
  }

  private generateCurl(request: RequestConfig): string {
    let curl = `curl -X ${request.method} '${request.url}'`;
    
    Object.entries(request.headers).forEach(([key, value]) => {
      curl += ` \\\n  -H '${key}: ${value}'`;
    });
    
    if (request.body && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) {
      curl += ` \\\n  -d '${request.body.replace(/'/g, "'\\''")}'`;
    }
    
    return curl;
  }

  private generateGo(request: RequestConfig): string {
    const headers = Object.entries(request.headers)
      .map(([k, v]) => `\t"${k}": "${v}",`)
      .join('\n');
    
    return `package main

import (
\t"fmt"
\t"io/ioutil"
\t"net/http"
\t"strings"
)

func main() {
\turl := "${request.url}"
\tmethod := "${request.method}"
\t
\tpayload := strings.NewReader(\`${request.body}\`)
\t
\tclient := &http.Client{}
\treq, err := http.NewRequest(method, url, payload)
\t
\tif err != nil {
\t\tfmt.Println(err)
\t\treturn
\t}
\t
\treq.Header.Add(${headers})
\t
\tres, err := client.Do(req)
\tif err != nil {
\t\tfmt.Println(err)
\t\treturn
\t}
\tdefer res.Body.Close()
\t
\tbody, err := ioutil.ReadAll(res.Body)
\tif err != nil {
\t\tfmt.Println(err)
\t\treturn
\t}
\t
\tfmt.Println(string(body))
}`;
  }

  private generateJava(request: RequestConfig): string {
    return `import java.io.*;
import java.net.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws Exception {
        URL url = new URL("${request.url}");
        HttpURLConnection conn = (HttpURLConnection) url.openConnection();
        conn.setRequestMethod("${request.method}");
        
        // Set headers
        ${Object.entries(request.headers).map(([k, v]) => `conn.setRequestProperty("${k}", "${v}");`).join('\n        ')}
        
        ${request.body && ['POST', 'PUT', 'PATCH'].includes(request.method) ? `
        // Enable output and send body
        conn.setDoOutput(true);
        try(OutputStream os = conn.getOutputStream()) {
            byte[] input = "${request.body}".getBytes("utf-8");
            os.write(input, 0, input.length);
        }` : ''}
        
        // Read response
        BufferedReader in = new BufferedReader(new InputStreamReader(conn.getInputStream()));
        String inputLine;
        StringBuffer response = new StringBuffer();
        
        while ((inputLine = in.readLine()) != null) {
            response.append(inputLine);
        }
        in.close();
        
        System.out.println(response.toString());
    }
}`;
  }

 
}