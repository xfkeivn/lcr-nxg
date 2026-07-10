*** Settings ***
    Documentation        验证 gateway.dbc 中 AirbagMsg.AirbagReady（气囊就绪）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN AirbagMsg.AirbagReady 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 AirbagMsg.AirbagReady（气囊就绪）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_077] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / AirbagMsg (0x112)
    [Teardown]    Log    [TC_CAN_077] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.AirbagMsg.AirbagReady
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.AirbagMsg}    ${CAN.Gateway.AirbagMsg.AirbagReady}    >= 0
    Log    CAN.Gateway.AirbagMsg.AirbagReady 断言通过: >= 0

*** Keywords ***
