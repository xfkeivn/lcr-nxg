*** Settings ***
    Documentation        验证 gateway.dbc 中 TPMSMsg.TirePressureFR（右前胎压）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN TPMSMsg.TirePressureFR 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 TPMSMsg.TirePressureFR（右前胎压）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_050] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / TPMSMsg (0x10B)
    [Teardown]    Log    [TC_CAN_050] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.TPMSMsg.TirePressureFR
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.TPMSMsg}    ${CAN.Gateway.TPMSMsg.TirePressureFR}    >= 0
    Log    CAN.Gateway.TPMSMsg.TirePressureFR 断言通过: >= 0

*** Keywords ***
