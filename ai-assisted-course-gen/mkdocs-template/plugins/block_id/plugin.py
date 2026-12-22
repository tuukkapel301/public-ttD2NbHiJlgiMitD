print(" Loaded plugin module: plugins.block_id_injector")

from mkdocs.plugins import BasePlugin
import re

class BlockIdPlugin(BasePlugin):
    OPEN_RE = re.compile(r'<!-- block-id:\s*(.*?)-open\s*-->')
    CLOSE_RE = re.compile(r'<!-- block-id:\s*(.*?)-close\s*-->')
    
    def on_post_page(self, output_content, page, **kwargs):
        """
        output_content: valmis HTML
        page.file.src_path: markdown-polku
        """
        path = page.file.src_path if page and page.file else "unknown.md"
        meta_tag = f'<meta name="md-path" content="{path}">\n'

        # lisää <head>-tagin alkuun
        if "<head>" in output_content:
            output_content = output_content.replace("<head>", f"<head>\n{meta_tag}", 1)
        else:
            # fallback jos head puuttuu
            output_content = meta_tag + output_content

        return output_content


    def on_page_content(self, html, **kwargs):
        """
        html: valmiiksi renderöity HTML
        Käydään läpi kommentit ja lisätään <div data-block-id="...">
        """
        # Etsitään open-close parit
        segments = []
        last_index = 0

        # Yksinkertainen regex joka löytää open ja close commentit
        pattern = re.compile(r'<!-- block-id:\s*(.*?)\-(open|close)\s*-->')
        matches = list(pattern.finditer(html))

        if not matches:
            return html

        new_html = ""
        stack = []

        prev_index = 0
        for m in matches:
            start, end = m.span()
            tag_id, typ = m.groups()

            # lisää html ennen kommenttia
            new_html += html[prev_index:start]

            if typ == 'open':
                new_html += f'<div data-block-id="{tag_id}">'
                stack.append(tag_id)
            else:  # close
                if stack and stack[-1] == tag_id:
                    new_html += "</div>"
                    stack.pop()
                else:
                    # jos sulkemista ei löydy, ignore
                    new_html += "" 

            prev_index = end

        # Lisää loput HTML:stä
        new_html += html[prev_index:]

        return new_html
